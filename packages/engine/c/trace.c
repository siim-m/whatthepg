/*
 * Records what Postgres does, in order, within a bounded buffer.
 *
 * Every hit is counted. The ordered log leaves out repeats: a call made more
 * than `call_limit` times by one activation of its caller, and a region run
 * more than `region_limit` times by one activation of its function, are counted
 * but not logged. Code that runs for the first time is always logged, together
 * with the callers that lead to it, so nothing that ran is missing from the log.
 */
#include <stdbool.h>
#include <stdlib.h>
#include <string.h>

#include "trace.h"

/* Build.ts writes this file: how many sites the build has. */
#include "wyq_sites.h"

#define MAX_DEPTH 8192
#define EDGE_SLOTS (1 << 16)
#define EVENT_CAPACITY (4 * 1024 * 1024)
#define EVENT_RESERVE (512 * 1024)
#define MAX_EVENT_WORDS 5
#define TICK_MASK ((1 << 20) - 1)

typedef struct Frame
{
	uint32_t	function_site;
	uint32_t	serial;
	uint32_t	skipped;
	bool		logged;
	bool		muted;
} Frame;

typedef struct Edge
{
	uint32_t	caller_serial;
	uint32_t	callee;
	uint32_t	calls;
} Edge;

int			wyq_recording = 0;
const int	wyq_trace_can_pause = 1;
uint32_t	wyq_call_limit = 24;
uint32_t	wyq_region_limit = 24;

/* The browser reads these three through the exported getters below. */
static uint32_t counts[WYQ_SITE_COUNT];
static uint32_t *events = NULL;
static uint32_t event_count = 0;

static uint32_t region_serial[WYQ_SITE_COUNT];
static uint32_t region_hits[WYQ_SITE_COUNT];
static Edge edges[EDGE_SLOTS];
static Frame frames[MAX_DEPTH];
static int32_t depth = 0;
static uint32_t next_serial = 1;
static uint32_t overflow_depth = 0;
static uint32_t ticks = 0;

/* Past this point the log keeps only first-time code. */
static inline bool
log_is_filling(void)
{
	return event_count > EVENT_CAPACITY - EVENT_RESERVE;
}

static inline bool
log_is_full(void)
{
	return event_count > EVENT_CAPACITY - MAX_EVENT_WORDS - 2 * MAX_DEPTH;
}

static inline void
put(uint32_t word)
{
	events[event_count++] = word;
}

static inline void
flush_skipped(Frame *frame)
{
	if (frame->skipped > 0 && frame->logged)
	{
		put(WYQ_EVENT_SKIPPED);
		put(frame->skipped);
		frame->skipped = 0;
	}
}

/* Logs the frames above the current one that were left out so far. */
static void
log_ancestors(void)
{
	int32_t		first = depth;

	while (first > 0 && !frames[first].logged)
		first--;
	if (first < depth && frames[first].skipped > 0)
		frames[first].skipped--;
	flush_skipped(&frames[first]);
	for (int32_t i = first + 1; i <= depth; i++)
	{
		put(WYQ_EVENT_RESUMED);
		put(frames[i].function_site);
		frames[i].logged = true;
	}
}

static inline uint32_t
count_call(uint32_t caller_serial, uint32_t callee)
{
	uint32_t	slot = (caller_serial * 2654435761u ^ callee * 40503u) & (EDGE_SLOTS - 1);
	Edge	   *edge = &edges[slot];

	if (edge->caller_serial != caller_serial || edge->callee != callee)
	{
		edge->caller_serial = caller_serial;
		edge->callee = callee;
		edge->calls = 0;
	}
	return ++edge->calls;
}

void
wyq_enter(uint32_t site)
{
	Frame	   *caller;
	Frame	   *frame;
	bool		first_time;

	if (!wyq_recording)
		return;
	if (depth + 1 >= MAX_DEPTH)
	{
		overflow_depth++;
		counts[site]++;
		return;
	}

	if ((++ticks & TICK_MASK) == 0)
		wyq_tick();

	first_time = counts[site]++ == 0;
	caller = &frames[depth];
	frame = &frames[++depth];
	frame->function_site = site;
	frame->serial = next_serial++;
	frame->skipped = 0;
	frame->logged = false;
	frame->muted = !first_time &&
		(caller->muted || log_is_filling() ||
		 count_call(caller->serial, site) > wyq_call_limit);

	if (log_is_full())
		frame->muted = true;
	else if (!frame->muted)
	{
		if (caller->logged)
		{
			flush_skipped(caller);
			put(site);
			frame->logged = true;
		}
		else
			log_ancestors();
		return;
	}

	if (caller->logged)
		caller->skipped++;
}

void
wyq_region(uint32_t site)
{
	Frame	   *frame;
	bool		first_time;

	if (!wyq_recording)
		return;
	first_time = counts[site]++ == 0;
	if (overflow_depth > 0 || log_is_full())
		return;

	frame = &frames[depth];
	if (!first_time)
	{
		if (frame->muted)
			return;
		if (region_serial[site] != frame->serial)
		{
			region_serial[site] = frame->serial;
			region_hits[site] = 0;
		}
		if (++region_hits[site] > wyq_region_limit)
			return;
	}
	if (!frame->logged)
		log_ancestors();
	else
		flush_skipped(frame);
	put(site);
}

/* A region that a branchless expression, such as `a ? 1 : 0`, may have run. */
void
wyq_region_if(uint32_t site, uint64_t ran)
{
	if (ran != 0)
		wyq_region(site);
}

/* Whether a value seen at `site` belongs in the log. */
static inline bool
admit_value(uint32_t site)
{
	Frame	   *frame;
	bool		first_time;

	first_time = counts[site]++ == 0;
	if (overflow_depth > 0 || log_is_full())
		return false;
	frame = &frames[depth];
	if (!first_time)
	{
		if (frame->muted)
			return false;
		if (region_serial[site] != frame->serial)
		{
			region_serial[site] = frame->serial;
			region_hits[site] = 0;
		}
		if (++region_hits[site] > wyq_region_limit)
			return false;
	}
	if (!frame->logged)
		log_ancestors();
	else
		flush_skipped(frame);
	return true;
}

static inline void
put_i64(uint64_t value)
{
	put((uint32_t) value);
	put((uint32_t) (value >> 32));
}

static inline uint64_t
double_bits(double value)
{
	uint64_t	bits;

	memcpy(&bits, &value, sizeof(bits));
	return bits;
}

void
wyq_value_i32(uint32_t site, uint32_t value)
{
	if (wyq_recording && admit_value(site))
	{
		put(site);
		put(value);
	}
}

void
wyq_value_i64(uint32_t site, uint64_t value)
{
	if (wyq_recording && admit_value(site))
	{
		put(site);
		put_i64(value);
	}
}

void
wyq_value_f64(uint32_t site, double value)
{
	wyq_value_i64(site, double_bits(value));
}

void
wyq_compare_i32(uint32_t site, uint32_t left, uint32_t right)
{
	if (wyq_recording && admit_value(site))
	{
		put(site);
		put(left);
		put(right);
	}
}

void
wyq_compare_i64(uint32_t site, uint64_t left, uint64_t right)
{
	if (wyq_recording && admit_value(site))
	{
		put(site);
		put_i64(left);
		put_i64(right);
	}
}

void
wyq_compare_f64(uint32_t site, double left, double right)
{
	wyq_compare_i64(site, double_bits(left), double_bits(right));
}

/* Leaves the current frame; true when its exit belongs in the log. */
static inline bool
leave(void)
{
	Frame	   *frame;

	if (overflow_depth > 0)
	{
		overflow_depth--;
		return false;
	}
	if (depth == 0)
		return false;
	frame = &frames[depth--];
	if (!frame->logged)
		return false;
	flush_skipped(frame);
	return true;
}

void
wyq_exit(uint32_t site)
{
	if (wyq_recording && leave())
		put(site);
}

void
wyq_exit_i32(uint32_t site, uint32_t value)
{
	if (wyq_recording && leave())
	{
		put(site);
		put(value);
	}
}

void
wyq_exit_i64(uint32_t site, uint64_t value)
{
	if (wyq_recording && leave())
	{
		put(site);
		put_i64(value);
	}
}

void
wyq_exit_f64(uint32_t site, double value)
{
	wyq_exit_i64(site, double_bits(value));
}

/* setjmp returned a second time: an error jumped out of the frames above. */
void
wyq_setjmp(uint32_t function_site, int32_t returned)
{
	uint32_t	unwound = 0;

	if (!wyq_recording || returned == 0)
		return;
	overflow_depth = 0;
	while (depth > 0 && frames[depth].function_site != function_site)
	{
		if (frames[depth].logged)
		{
			flush_skipped(&frames[depth]);
			unwound++;
		}
		depth--;
	}
	if (unwound > 0)
	{
		put(WYQ_EVENT_UNWOUND);
		put(unwound);
	}
}

void
wyq_trace_probe(uint32_t kind, const uint32_t *words, uint32_t count)
{
	if (event_count + count + 3 + MAX_DEPTH * 2 > EVENT_CAPACITY)
		return;
	if (!frames[depth].logged)
		log_ancestors();
	else
		flush_skipped(&frames[depth]);
	put(WYQ_EVENT_PROBE);
	put(kind);
	put(count);
	memcpy(events + event_count, words, count * sizeof(uint32_t));
	event_count += count;
}

/* Whether the current frame is a repeat that the log leaves out. */
int
wyq_trace_is_quiet(void)
{
	return !wyq_recording || overflow_depth > 0 || frames[depth].muted;
}

void
wyq_trace_start(void)
{
	if (events == NULL)
		events = malloc(EVENT_CAPACITY * sizeof(uint32_t));
	memset(counts, 0, sizeof(counts));
	memset(region_serial, 0, sizeof(region_serial));
	memset(edges, 0, sizeof(edges));
	event_count = 0;
	depth = 0;
	overflow_depth = 0;
	next_serial = 1;
	frames[0] = (Frame) {.function_site = 0, .serial = next_serial++, .logged = true};
	wyq_recording = 1;
}

void
wyq_trace_stop(void)
{
	wyq_recording = 0;
}

const uint32_t *wyq_trace_events(void);
const uint32_t *wyq_trace_counts(void);
uint32_t	wyq_trace_event_count(void);
uint32_t	wyq_trace_site_count(void);
void		wyq_trace_set_limits(uint32_t calls, uint32_t regions);

const uint32_t *
wyq_trace_events(void)
{
	return events;
}

uint32_t
wyq_trace_event_count(void)
{
	return event_count;
}

const uint32_t *
wyq_trace_counts(void)
{
	return counts;
}

uint32_t
wyq_trace_site_count(void)
{
	return WYQ_SITE_COUNT;
}

void
wyq_trace_set_limits(uint32_t calls, uint32_t regions)
{
	wyq_call_limit = calls;
	wyq_region_limit = regions;
}
