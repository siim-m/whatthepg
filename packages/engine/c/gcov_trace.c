/*
 * The recorder's interface on top of gcov, GCC's own coverage tool.
 *
 * src/verify builds the server natively with this instead of trace.c, to check
 * the line counts that the browser build reports against an independent tool.
 */
#include "trace.h"

extern void __gcov_reset(void);
extern void __gcov_dump(void);
extern void wtpg_probes_reset(void);

int			wtpg_recording = 0;
const int	wtpg_trace_can_pause = 0;

bool
wtpg_trace_start(void)
{
	wtpg_recording = 1;
	__gcov_reset();
	return true;
}

void
wtpg_trace_stop(void)
{
	if (wtpg_recording)
		__gcov_dump();
	wtpg_recording = 0;
}

int32_t
wtpg_depth(void)
{
	return 0;
}

void
wtpg_setjmp(int32_t target, int32_t returned)
{
}

void
wtpg_probes_reset(void)
{
}
