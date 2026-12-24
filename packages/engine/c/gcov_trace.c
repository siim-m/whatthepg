/*
 * The recorder's interface on top of gcov, GCC's own coverage tool.
 *
 * src/verify builds the server natively with this instead of trace.c, to check
 * the line counts that the browser build reports against an independent tool.
 */
#include "trace.h"

extern void __gcov_reset(void);
extern void __gcov_dump(void);
extern void wyq_probes_reset(void);

int			wyq_recording = 0;
const int	wyq_trace_can_pause = 0;

bool
wyq_trace_start(void)
{
	wyq_recording = 1;
	__gcov_reset();
	return true;
}

void
wyq_trace_stop(void)
{
	if (wyq_recording)
		__gcov_dump();
	wyq_recording = 0;
}

int32_t
wyq_depth(void)
{
	return 0;
}

void
wyq_setjmp(int32_t target, int32_t returned)
{
}

void
wyq_probes_reset(void)
{
}
