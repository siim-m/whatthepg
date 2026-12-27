/*
 * Records what Postgres does, in order, within a bounded buffer.
 *
 * Every hit is counted. The ordered log leaves out repeats: a call that one
 * activation of a function has made REPEAT_LIMIT times already, and a region it
 * has run that often. A call that ends logs how often its repeated regions ran in
 * all. Calls of a function that the log holds CALL_LIMIT times are left out too,
 * and an event marks where a caller's log starts to miss them. Should the buffer
 * fill up, another marks where that happens to everything. Code that runs for the
 * first time is always logged while there is any room, together with the callers
 * that lead to it.
 */
#include <stdbool.h>
#include <stdlib.h>
#include <string.h>

#include "trace.h"

/* Build.ts writes this file: how many sites the build has. */
#include "wtpg_sites.h"

#define MAX_DEPTH 8192
#define MAX_REPEATED (1 << 16)
#define MAX_SAVED (1 << 18)
#define REPEAT_LIMIT 24
#define CALL_LIMIT 2000
#define EVENT_CAPACITY (4 * 1024 * 1024)
#define EVENT_RESERVE (512 * 1024)
#define MAX_EVENT_WORDS 5

/* What a frame may still need: to resume it, its gap, its skipped calls, its exit, its unwinding. */
#define FRAME_WORDS (2 + 2 + 2 + 3 + 2)
#define REPEATED_WORDS 3
#define TICK_MASK ((1 << 20) - 1)

typedef struct Frame
{
	uint32_t	function_site;
	uint32_t	serial;
	uint32_t	skipped;
	uint32_t	first_repeated;
	uint32_t	first_saved;
	bool		logged;
	bool		muted;
	bool		has_gap;
} Frame;

typedef struct Saved
{
	uint32_t	site;
	uint32_t	serial;
	uint32_t	hits;
} Saved;

int			wtpg_recording = 0;
const int	wtpg_trace_can_pause = 1;

/* The browser reads these three through the exported getters below. */
static uint32_t counts[WTPG_SITE_COUNT];
static uint32_t *events = NULL;
static uint32_t event_count = 0;

/* For each site, the activation that ran it last and how often it has. */
static uint32_t serial_of[WTPG_SITE_COUNT];
static uint32_t hits_of[WTPG_SITE_COUNT];

/* For each function's first site, how many activations it has on the stack. */
static uint32_t active[WTPG_SITE_COUNT];

/* For each function's first site, how many activations the log holds. */
static uint32_t logged_calls[WTPG_SITE_COUNT];

static Frame frames[MAX_DEPTH];
static int32_t depth = 0;
static uint32_t repeated[MAX_REPEATED];
static uint32_t repeated_count = 0;
static Saved saved[MAX_SAVED];
static uint32_t saved_count = 0;
static uint32_t next_serial = 1;
static uint32_t overflow_depth = 0;
static uint32_t ticks = 0;
static bool is_cut = false;

/* Functions that have been entered and not left, recorded or not, now and when recording began. */
static int32_t entered = 0;
static int32_t entered_before = 0;

static inline void
put(uint32_t word)
{
	events[event_count++] = word;
}

static inline bool
has_room_for(uint32_t words)
{
	return event_count + words + REPEATED_WORDS * repeated_count +
		FRAME_WORDS * (uint32_t) (depth + 2) <= EVENT_CAPACITY;
}

/* Marks the point from which the log leaves out more than repeats. */
static void
mark_cut(void)
{
	if (is_cut || !has_room_for(MAX_EVENT_WORDS))
		return;
	is_cut = true;
	put(WTPG_EVENT_CUT);
	put(0);
}

/* Past this point the log keeps only first-time code. */
static inline bool
log_is_filling(void)
{
	if (event_count <= EVENT_CAPACITY - EVENT_RESERVE)
		return false;
	mark_cut();
	return true;
}

static inline void
flush_skipped(Frame *frame)
{
	if (frame->skipped > 0 && frame->logged)
	{
		put(WTPG_EVENT_SKIPPED);
		put(frame->skipped);
		frame->skipped = 0;
	}
}

/* Logs the frames up to `last` that were left out so far. */
static void
log_frames(int32_t last)
{
	int32_t		first = last;

	while (first > 0 && !frames[first].logged)
		first--;
	if (first < last && frames[first].skipped > 0)
		frames[first].skipped--;
	flush_skipped(&frames[first]);
	for (int32_t i = first + 1; i <= last; i++)
	{
		put(WTPG_EVENT_RESUMED);
		put(frames[i].function_site);
		frames[i].logged = true;
	}
}

/* Counts what `frame` does at `site`, which activations further up may be counting too. */
static inline uint32_t
count_hit(Frame *frame, uint32_t site, bool is_shared)
{
	if (serial_of[site] != frame->serial)
	{
		if (is_shared && serial_of[site] != 0)
		{
			if (saved_count < MAX_SAVED)
				saved[saved_count++] = (Saved) {site, serial_of[site], hits_of[site]};
			else
				mark_cut();
		}
		serial_of[site] = frame->serial;
		hits_of[site] = 0;
	}
	return ++hits_of[site];
}

/* Whether something that runs at `site` belongs in the log. */
static inline bool
admit(uint32_t site)
{
	Frame	   *frame = &frames[depth];
	bool		first_time = counts[site]++ == 0;

	if (overflow_depth > 0 || !has_room_for(MAX_EVENT_WORDS + REPEATED_WORDS))
		return false;
	if (frame->muted)
	{
		if (!first_time)
			return false;
	}
	else
	{
		uint32_t	hits = count_hit(frame, site, active[frame->function_site] > 1);

		if (hits > REPEAT_LIMIT + 1)
			return false;
		if (hits == REPEAT_LIMIT + 1)
		{
			if (repeated_count < MAX_REPEATED)
			{
				repeated[repeated_count++] = site;
				return false;
			}
			mark_cut();
		}
	}
	if (!frame->logged)
		log_frames(depth);
	else
		flush_skipped(frame);
	return true;
}

/* Takes the current frame off the stack, after logging what it left out. */
static Frame *
pop(void)
{
	Frame	   *frame = &frames[depth];

	if (frame->logged)
	{
		flush_skipped(frame);
		for (uint32_t i = frame->first_repeated; i < repeated_count; i++)
		{
			put(WTPG_EVENT_REPEATED);
			put(repeated[i]);
			put(hits_of[repeated[i]]);
		}
	}
	repeated_count = frame->first_repeated;
	while (saved_count > frame->first_saved)
	{
		Saved	   *entry = &saved[--saved_count];

		serial_of[entry->site] = entry->serial;
		hits_of[entry->site] = entry->hits;
	}
	active[frame->function_site]--;
	depth--;
	return frame;
}

/* Ends the frames above `target`, which an error jumped out of. */
static void
unwind(int32_t target)
{
	overflow_depth = 0;
	while (depth > target)
	{
		if (pop()->logged)
		{
			put(WTPG_EVENT_UNWOUND);
			put(1);
		}
	}
}

/* Marks the point from which a frame's log misses calls that aren't repeats. */
static inline void
mark_gap(Frame *frame)
{
	if (frame->has_gap || !frame->logged || !has_room_for(MAX_EVENT_WORDS))
		return;
	frame->has_gap = true;
	flush_skipped(frame);
	put(WTPG_EVENT_GAP);
	put(0);
}

void
wtpg_enter(uint32_t site)
{
	Frame	   *caller;
	Frame	   *frame;
	bool		first_time;
	bool		muted;

	entered++;
	if ((++ticks & TICK_MASK) == 0)
		wtpg_tick();
	if (!wtpg_recording)
		return;

	first_time = counts[site]++ == 0;
	if (depth + 1 >= MAX_DEPTH)
	{
		overflow_depth++;
		mark_cut();
		return;
	}

	caller = &frames[depth];
	muted = caller->muted || log_is_filling() ||
		count_hit(caller, site, true) > REPEAT_LIMIT;
	if (!muted && logged_calls[site] >= CALL_LIMIT)
	{
		muted = true;
		mark_gap(caller);
	}
	frame = &frames[++depth];
	frame->function_site = site;
	frame->serial = next_serial++;
	frame->skipped = 0;
	frame->first_repeated = repeated_count;
	frame->first_saved = saved_count;
	frame->logged = false;
	frame->muted = muted && !first_time;
	frame->has_gap = false;
	active[site]++;

	if ((first_time || !muted) && has_room_for(MAX_EVENT_WORDS))
	{
		if (caller->logged)
			flush_skipped(caller);
		else
			log_frames(depth - 1);
		put(site);
		frame->logged = true;
		logged_calls[site]++;
	}
	else
	{
		frame->muted = true;
		if (caller->logged)
			caller->skipped++;
	}
}

void
wtpg_region(uint32_t site)
{
	if (wtpg_recording && admit(site))
		put(site);
}

/* A region that a branchless expression, such as `a ? 1 : 0`, may have run. */
void
wtpg_region_if(uint32_t site, uint64_t ran)
{
	if (ran != 0)
		wtpg_region(site);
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
wtpg_value_i32(uint32_t site, uint32_t value)
{
	if (wtpg_recording && admit(site))
	{
		put(site);
		put(value);
	}
}

void
wtpg_value_i64(uint32_t site, uint64_t value)
{
	if (wtpg_recording && admit(site))
	{
		put(site);
		put_i64(value);
	}
}

void
wtpg_value_f64(uint32_t site, double value)
{
	wtpg_value_i64(site, double_bits(value));
}

void
wtpg_compare_i32(uint32_t site, uint32_t left, uint32_t right)
{
	if (wtpg_recording && admit(site))
	{
		put(site);
		put(left);
		put(right);
	}
}

void
wtpg_compare_i64(uint32_t site, uint64_t left, uint64_t right)
{
	if (wtpg_recording && admit(site))
	{
		put(site);
		put_i64(left);
		put_i64(right);
	}
}

void
wtpg_compare_f64(uint32_t site, double left, double right)
{
	wtpg_compare_i64(site, double_bits(left), double_bits(right));
}

/* Leaves the current frame; true when its exit belongs in the log. */
static inline bool
leave(void)
{
	if (overflow_depth > 0)
	{
		overflow_depth--;
		return false;
	}
	return depth > 0 && pop()->logged;
}

void
wtpg_exit(uint32_t site)
{
	entered--;
	if (wtpg_recording && leave())
		put(site);
}

void
wtpg_exit_i32(uint32_t site, uint32_t value)
{
	entered--;
	if (wtpg_recording && leave())
	{
		put(site);
		put(value);
	}
}

void
wtpg_exit_i64(uint32_t site, uint64_t value)
{
	entered--;
	if (wtpg_recording && leave())
	{
		put(site);
		put_i64(value);
	}
}

void
wtpg_exit_f64(uint32_t site, double value)
{
	wtpg_exit_i64(site, double_bits(value));
}

int32_t
wtpg_depth(void)
{
	return entered;
}

/* setjmp returned to the function at `target`; the second time, an error jumped there. */
void
wtpg_setjmp(int32_t target, int32_t returned)
{
	if (returned == 0)
		return;
	entered = target;
	if (wtpg_recording && target - entered_before < MAX_DEPTH)
		unwind(target - entered_before);
}

void
wtpg_trace_probe(uint32_t kind, const uint32_t *words, uint32_t count)
{
	if (!has_room_for(count + 3))
		return;
	if (!frames[depth].logged)
		log_frames(depth);
	else
		flush_skipped(&frames[depth]);
	put(WTPG_EVENT_PROBE);
	put(kind);
	put(count);
	memcpy(events + event_count, words, count * sizeof(uint32_t));
	event_count += count;
}

bool
wtpg_trace_start(void)
{
	if (events == NULL)
		events = malloc(EVENT_CAPACITY * sizeof(uint32_t));
	if (events == NULL)
		return false;
	memset(counts, 0, sizeof(counts));
	memset(serial_of, 0, sizeof(serial_of));
	memset(active, 0, sizeof(active));
	memset(logged_calls, 0, sizeof(logged_calls));
	event_count = 0;
	depth = 0;
	repeated_count = 0;
	saved_count = 0;
	overflow_depth = 0;
	next_serial = 1;
	is_cut = false;
	entered_before = entered;
	frames[0] = (Frame) {.serial = next_serial++, .logged = true};
	wtpg_recording = 1;
	return true;
}

void
wtpg_trace_stop(void)
{
	if (!wtpg_recording)
		return;
	unwind(0);
	wtpg_recording = 0;
}

const uint32_t *wtpg_trace_events(void);
const uint32_t *wtpg_trace_counts(void);
uint32_t	wtpg_trace_event_count(void);
uint32_t	wtpg_trace_site_count(void);

const uint32_t *
wtpg_trace_events(void)
{
	return events;
}

uint32_t
wtpg_trace_event_count(void)
{
	return event_count;
}

const uint32_t *
wtpg_trace_counts(void)
{
	return counts;
}

uint32_t
wtpg_trace_site_count(void)
{
	return WTPG_SITE_COUNT;
}
