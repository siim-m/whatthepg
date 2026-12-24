/*
 * The recorder that instrumented Postgres code calls into.
 *
 * InstrumentUnit.ts gives every function, source region, scalar assignment,
 * compared pair of numbers and return value in Postgres a number, its "site",
 * and adds a call here at each one. This file knows nothing about Postgres.
 */
#ifndef WYQ_TRACE_H
#define WYQ_TRACE_H

#include <stdint.h>

/* SYNC: packages/trace/src/Event.ts reads these reserved site numbers. */
enum
{
	WYQ_EVENT_SKIPPED = 1,		/* n: calls left out of the current frame */
	WYQ_EVENT_PROBE = 2,		/* kind, n, then n words */
	WYQ_EVENT_UNWOUND = 3,		/* n: recorded frames an error jumped out of */
	WYQ_EVENT_RESUMED = 4,		/* site: a frame recorded only from here on */
	WYQ_FIRST_SITE = 16
};

extern int	wyq_recording;

/* Calls that InstrumentUnit.ts inserts. */
extern void wyq_enter(uint32_t site);
extern void wyq_region(uint32_t site);
extern void wyq_region_if(uint32_t site, uint64_t ran);
extern void wyq_exit(uint32_t site);
extern void wyq_exit_i32(uint32_t site, uint32_t value);
extern void wyq_exit_i64(uint32_t site, uint64_t value);
extern void wyq_exit_f64(uint32_t site, double value);
extern void wyq_value_i32(uint32_t site, uint32_t value);
extern void wyq_value_i64(uint32_t site, uint64_t value);
extern void wyq_value_f64(uint32_t site, double value);
extern void wyq_compare_i32(uint32_t site, uint32_t left, uint32_t right);
extern void wyq_compare_i64(uint32_t site, uint64_t left, uint64_t right);
extern void wyq_compare_f64(uint32_t site, double left, double right);
extern void wyq_setjmp(uint32_t function_site, int32_t returned);

/* Calls that the driver and the probes make. */
extern void wyq_trace_start(void);
extern void wyq_trace_stop(void);
extern void wyq_trace_probe(uint32_t kind, const uint32_t *words, uint32_t count);
extern int	wyq_trace_is_quiet(void);

/* Whether clearing wyq_recording keeps what follows out of the trace. */
extern const int wyq_trace_can_pause;

/* The driver implements this: called once every million or so function calls. */
extern void wyq_tick(void);

#endif
