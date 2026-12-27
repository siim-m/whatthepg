/*
 * The recorder that instrumented Postgres code calls into.
 *
 * InstrumentUnit.ts gives every function, source region, scalar assignment,
 * compared pair of numbers and return value in Postgres a number, its "site",
 * and adds a call here at each one. This file knows nothing about Postgres.
 */
#ifndef WTPG_TRACE_H
#define WTPG_TRACE_H

#include <stdbool.h>
#include <stdint.h>

/* SYNC: packages/trace/src/Trace.ts reads these reserved site numbers; build/Sites.ts has the first free one. */
enum
{
	WTPG_EVENT_SKIPPED = 1,		/* n: calls left out of the current frame */
	WTPG_EVENT_PROBE = 2,		/* kind, n, then n words */
	WTPG_EVENT_UNWOUND = 3,		/* n: recorded frames an error jumped out of */
	WTPG_EVENT_RESUMED = 4,		/* site: a frame recorded only from here on */
	WTPG_EVENT_REPEATED = 5,		/* site, n: how often the frame ran it in all */
	WTPG_EVENT_CUT = 6,			/* 0: from here on, only first-time code */
	WTPG_EVENT_GAP = 7,			/* 0: from here on, the frame's log misses calls */
	WTPG_FIRST_SITE = 16
};

extern int	wtpg_recording;

/* Calls that InstrumentUnit.ts inserts. */
extern void wtpg_enter(uint32_t site);
extern void wtpg_region(uint32_t site);
extern void wtpg_region_if(uint32_t site, uint64_t ran);
extern void wtpg_exit(uint32_t site);
extern void wtpg_exit_i32(uint32_t site, uint32_t value);
extern void wtpg_exit_i64(uint32_t site, uint64_t value);
extern void wtpg_exit_f64(uint32_t site, double value);
extern void wtpg_value_i32(uint32_t site, uint32_t value);
extern void wtpg_value_i64(uint32_t site, uint64_t value);
extern void wtpg_value_f64(uint32_t site, double value);
extern void wtpg_compare_i32(uint32_t site, uint32_t left, uint32_t right);
extern void wtpg_compare_i64(uint32_t site, uint64_t left, uint64_t right);
extern void wtpg_compare_f64(uint32_t site, double left, double right);

/* A function that calls setjmp keeps its depth, to come back to. */
extern int32_t wtpg_depth(void);
extern void wtpg_setjmp(int32_t target, int32_t returned);

/* Calls that the driver and the probes make. */
extern bool wtpg_trace_start(void);
extern void wtpg_trace_stop(void);
extern void wtpg_trace_probe(uint32_t kind, const uint32_t *words, uint32_t count);

/* Whether clearing wtpg_recording keeps what follows out of the trace. */
extern const int wtpg_trace_can_pause;

/* The driver implements this: called once every million or so function calls. */
extern void wtpg_tick(void);

#endif
