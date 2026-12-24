/*
 * Runs Postgres as a library: start it once, then hand it one query at a time.
 *
 * Postgres' own main() starts the server in single-user mode. When it is ready
 * and asks standard input for the first command, control goes back to the host.
 * From then on wyq_run() does what the loop in PostgresMain() does for a Query
 * message. That loop needs functions private to postgres.c, so this file
 * includes the upstream file whole; its line numbers stay as upstream has them.
 */
#include "postgres.h"

#include <stdio.h>
#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#define EXPORTED EMSCRIPTEN_KEEPALIVE
#else
#define EXPORTED
#endif

static int	read_command_byte(FILE *stream);

#undef getc
#define getc(stream) read_command_byte(stream)
#include "../../../postgres-source/src/backend/tcop/postgres.c"
#undef getc

#include "commands/explain.h"
#include "commands/explain_format.h"
#include "executor/execdesc.h"
#include "executor/executor.h"

#include "probes.h"
#include "trace.h"

/* SYNC: packages/engine/src/runtime/Server.ts passes these flags. */
enum
{
	RUN_RECORDED = 1,
	RUN_COUNTING_ROWS = 2
};

typedef struct Output
{
	char	   *data;
	uint32_t	length;
	uint32_t	capacity;
} Output;

static Output reply;
static Output plans;
static bool counting_rows = false;
static int	executor_depth = 0;

static void
output_append(Output *output, const void *data, uint32_t length)
{
	if (output->length + length > output->capacity)
	{
		output->capacity = Max((output->length + length) * 2, 65536);
		output->data = realloc(output->data, output->capacity);
	}
	memcpy(output->data + output->length, data, length);
	output->length += length;
}

/* A client connection that collects what the server sends. */

static void
reply_reset(void)
{
}

static int
reply_flush(void)
{
	return 0;
}

static bool
reply_is_send_pending(void)
{
	return false;
}

static int
reply_put(char type, const char *body, size_t length)
{
	uint32_t	framed_length = pg_hton32((uint32) length + 4);

	output_append(&reply, &type, 1);
	output_append(&reply, &framed_length, 4);
	output_append(&reply, body, (uint32_t) length);
	return 0;
}

static void
reply_put_noblock(char type, const char *body, size_t length)
{
	(void) reply_put(type, body, length);
}

static const PQcommMethods reply_methods = {
	.comm_reset = reply_reset,
	.flush = reply_flush,
	.flush_if_writable = reply_flush,
	.is_send_pending = reply_is_send_pending,
	.putmessage = reply_put,
	.putmessage_noblock = reply_put_noblock
};

/* Hands back each finished top-level plan as EXPLAIN (FORMAT JSON) prints it. */

static void
on_executor_start(QueryDesc *query, int flags)
{
	if (counting_rows && executor_depth == 0 && (flags & EXEC_FLAG_EXPLAIN_ONLY) == 0)
		query->instrument_options |= INSTRUMENT_ROWS | INSTRUMENT_BUFFERS;
	standard_ExecutorStart(query, flags);
}

static void
on_executor_run(QueryDesc *query, ScanDirection direction, uint64 count)
{
	executor_depth++;
	PG_TRY();
	{
		standard_ExecutorRun(query, direction, count);
	}
	PG_FINALLY();
	{
		executor_depth--;
	}
	PG_END_TRY();
}

static void
on_executor_end(QueryDesc *query)
{
	int			recording = wyq_recording;

	if (executor_depth == 0 && query->estate != NULL)
	{
		MemoryContext previous = MemoryContextSwitchTo(query->estate->es_query_cxt);
		ExplainState *state = NewExplainState();

		wyq_recording = 0;
		state->analyze = query->instrument_options != 0;
		state->buffers = state->analyze;
		state->costs = true;
		state->format = EXPLAIN_FORMAT_JSON;
		ExplainBeginOutput(state);
		ExplainOpenGroup("Query", NULL, true, state);
		ExplainPrintPlan(state, query);
		ExplainCloseGroup("Query", NULL, true, state);
		ExplainEndOutput(state);
		output_append(&plans, state->str->data, state->str->len);
		output_append(&plans, "\x1e", 1);
		MemoryContextSwitchTo(previous);
		wyq_recording = recording;
	}
	standard_ExecutorEnd(query);
}

/*
 * A browser delivers no signals while a query runs, so deliver SIGALRM by hand.
 * statement_timeout then works as it does on a server.
 */
void
wyq_tick(void)
{
	int			recording = wyq_recording;

	wyq_recording = 0;
	raise(SIGALRM);
	wyq_recording = recording;
}

static void
recover_from_error(void)
{
	error_context_stack = NULL;
	HOLD_INTERRUPTS();
	disable_all_timeouts(false);
	QueryCancelPending = false;
	DoingCommandRead = false;
	pq_comm_reset();
	EmitErrorReport();
	debug_query_string = NULL;
	AbortCurrentTransaction();
	PortalErrorCleanup();
	jit_reset_after_error();
	MemoryContextSwitchTo(MessageContext);
	FlushErrorState();
	xact_started = false;
	executor_depth = 0;
	RESUME_INTERRUPTS();
}

/* Runs one simple-protocol Query message, as PostgresMain() would. */
EXPORTED void
wyq_run(const char *sql, int flags)
{
	sigjmp_buf	on_error;
	sigjmp_buf *previous = PG_exception_stack;

	whereToSendOutput = DestRemote;
	PqCommMethods = &reply_methods;
	ExecutorStart_hook = on_executor_start;
	ExecutorRun_hook = on_executor_run;
	ExecutorEnd_hook = on_executor_end;
	counting_rows = (flags & RUN_COUNTING_ROWS) != 0;
	reply.length = 0;
	plans.length = 0;

	if (sigsetjmp(on_error, 1) == 0)
	{
		PG_exception_stack = &on_error;
		DoingCommandRead = false;
		MemoryContextSwitchTo(MessageContext);
		MemoryContextReset(MessageContext);
		InvalidateCatalogSnapshotConditionally();
		if (flags & RUN_RECORDED)
		{
			wyq_probes_reset();
			wyq_trace_start();
		}
		SetCurrentStatementStartTimestamp();
		exec_simple_query(sql);
		wyq_trace_stop();
	}
	else
	{
		wyq_trace_stop();
		recover_from_error();
	}
	PG_exception_stack = previous;

	if (!IsTransactionOrTransactionBlock())
		pgstat_report_stat(true);
	ReportChangedGUCOptions();
	ReadyForQuery(whereToSendOutput);
}

EXPORTED const char *
wyq_reply(void)
{
	return reply.data;
}

EXPORTED uint32_t
wyq_reply_length(void)
{
	return reply.length;
}

EXPORTED const char *
wyq_plans(void)
{
	return plans.data;
}

EXPORTED uint32_t
wyq_plans_length(void)
{
	return plans.length;
}

#ifdef __EMSCRIPTEN__

static int
read_command_byte(FILE *stream)
{
	if (getenv("WYQ_SERVE") == NULL)
		return fgetc(stream);
	emscripten_exit_with_live_runtime();
	return EOF;
}

#else

extern const uint32_t *wyq_trace_events(void);
extern const uint32_t *wyq_trace_counts(void);
extern uint32_t wyq_trace_event_count(void);
extern uint32_t wyq_trace_site_count(void);

static void
write_output(int number, const char *suffix, const void *data, size_t length)
{
	char		path[MAXPGPATH];
	FILE	   *file;

	snprintf(path, sizeof(path), "%s/%03d.%s", getenv("WYQ_OUTPUT"), number, suffix);
	file = fopen(path, "wb");
	if (file == NULL || fwrite(data, 1, length, file) != length)
		elog(FATAL, "could not write \"%s\": %m", path);
	fclose(file);
}

/*
 * The native build runs each query of the file WYQ_SERVE names, then exits.
 * Queries end with a 0x1e byte; one that starts with a 0x01 byte is recorded.
 */
static int
read_command_byte(FILE *stream)
{
	const char *script = getenv("WYQ_SERVE");
	StringInfoData query;
	FILE	   *file;
	int			byte;
	int			number = 0;

	if (script == NULL)
		return fgetc(stream);
	file = fopen(script, "rb");
	if (file == NULL)
		elog(FATAL, "could not read \"%s\": %m", script);
	MemoryContextSwitchTo(TopMemoryContext);
	initStringInfo(&query);
	while ((byte = fgetc(file)) != EOF)
	{
		bool		recorded;

		if (byte != 0x1e)
		{
			appendStringInfoChar(&query, byte);
			continue;
		}
		recorded = query.data[0] == 0x01;
		wyq_run(query.data + (recorded ? 1 : 0),
				recorded ? RUN_RECORDED | RUN_COUNTING_ROWS : 0);
		if (recorded)
		{
			write_output(number, "counts", wyq_trace_counts(),
						 wyq_trace_site_count() * sizeof(uint32_t));
			write_output(number, "events", wyq_trace_events(),
						 wyq_trace_event_count() * sizeof(uint32_t));
			write_output(number, "plans", plans.data, plans.length);
		}
		write_output(number, "reply", reply.data, reply.length);
		number++;
		resetStringInfo(&query);
	}
	fclose(file);
	whereToSendOutput = DestNone;
	return EOF;
}

#endif
