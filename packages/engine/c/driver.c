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
#include "access/xact.h"
#include "commands/defrem.h"
#include "executor/execdesc.h"
#include "executor/executor.h"
#include "nodes/nodeFuncs.h"

#include "probes.h"
#include "trace.h"

/* SYNC: packages/engine/src/runtime/Postgres.ts passes these flags. */
enum
{
	RUN_RECORDED = 1,
	RUN_COUNTING_ROWS = 2
};

/* How much one query may send back or list as plans before it fails. */
#define MAX_OUTPUT (16 * 1024 * 1024)

typedef struct Output
{
	char	   *data;
	uint32_t	length;
	uint32_t	capacity;
} Output;

static Output reply;
static Output plans;
static Output statements;
static bool running = false;
static bool wrote = false;
static bool counting_rows = false;
static int	executor_depth = 0;

/* Forgets what the query sent so far when it is too much, to leave room for the error. */
static void
output_append(Output *output, const void *data, size_t length)
{
	size_t		needed = output->length + length;

	if (needed > output->capacity)
	{
		size_t		capacity = Max(needed * 2, 65536);
		char	   *grown = needed > MAX_OUTPUT ? NULL : realloc(output->data, capacity);

		if (grown == NULL)
		{
			output->length = 0;
			ereport(ERROR,
					(errcode(ERRCODE_PROGRAM_LIMIT_EXCEEDED),
					 errmsg("this query returns more than fits in a browser tab"),
					 errhint("The page takes 16 MB at most. Add a LIMIT, or ask for less.")));
		}
		output->data = grown;
		output->capacity = capacity;
	}
	memcpy(output->data + output->length, data, length);
	output->length += length;
}

static void
output_format(Output *output, const char *format,...) pg_attribute_printf(2, 3);

static void
output_format(Output *output, const char *format,...)
{
	char		text[256];
	va_list		arguments;
	int			length;

	va_start(arguments, format);
	length = vsnprintf(text, sizeof(text), format, arguments);
	va_end(arguments);
	output_append(output, text, Min(length, sizeof(text) - 1));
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
	output_append(&reply, body, length);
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

/* AFTER triggers and foreign keys run their own queries here. */
static void
on_executor_finish(QueryDesc *query)
{
	executor_depth++;
	PG_TRY();
	{
		standard_ExecutorFinish(query);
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

	if (executor_depth == 0 && query->estate != NULL && (!recording || wyq_trace_can_pause))
	{
		MemoryContext previous = MemoryContextSwitchTo(query->estate->es_query_cxt);
		ExplainState *state;

		wyq_recording = 0;
		state = NewExplainState();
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

	if (!running)
		return;
	wyq_recording = 0;
	raise(SIGALRM);
	wyq_recording = recording;
}

static pg_stack_base_t stack_base;

/* Only what writes gets a transaction id. */
static void
note_writes(XactEvent event, void *context)
{
	if (TransactionIdIsValid(GetTopTransactionIdIfAny()))
		wrote = true;
}

static void
start_running(void)
{
	stack_base = set_stack_base();
	restore_stack_base(stack_base);
	running = true;
}

static void
stop_running(void)
{
	restore_stack_base(stack_base);
	running = false;
}

#ifdef __EMSCRIPTEN__

/* A browser gives a worker about a megabyte of stack, which holds this many calls at the least. */
#define MAX_CALLS 2500
#define FAR_AWAY ((pg_stack_base_t) 0x7fffffff)

extern void __real_check_stack_depth(void);
extern void __wrap_check_stack_depth(void);
extern bool __real_stack_is_too_deep(void);
extern bool __wrap_stack_is_too_deep(void);

/*
 * Postgres measures its stack in memory, where a browser keeps only a part of it.
 * Past that many calls, a base far away makes Postgres find its stack too deep.
 */
static void
mind_the_browsers_stack(void)
{
	if (running)
		restore_stack_base(wyq_depth() > MAX_CALLS ? FAR_AWAY : stack_base);
}

void
__wrap_check_stack_depth(void)
{
	mind_the_browsers_stack();
	__real_check_stack_depth();
}

bool
__wrap_stack_is_too_deep(void)
{
	mind_the_browsers_stack();
	return __real_stack_is_too_deep();
}

#endif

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
	int32_t		depth = wyq_depth();

	start_running();

	whereToSendOutput = DestRemote;
	PqCommMethods = &reply_methods;
	if (ExecutorStart_hook == NULL)
		RegisterXactCallback(note_writes, NULL);
	ExecutorStart_hook = on_executor_start;
	ExecutorRun_hook = on_executor_run;
	ExecutorFinish_hook = on_executor_finish;
	ExecutorEnd_hook = on_executor_end;
	counting_rows = (flags & RUN_COUNTING_ROWS) != 0;
	reply.length = 0;
	plans.length = 0;
	wrote = false;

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
			if (!wyq_trace_start())
				ereport(ERROR,
						(errcode(ERRCODE_OUT_OF_MEMORY),
						 errmsg("this browser tab is out of memory")));
		}
		SetCurrentStatementStartTimestamp();
		exec_simple_query(sql);
		wyq_trace_stop();
	}
	else
	{
		wyq_setjmp(depth, 1);
		wyq_trace_stop();
		stop_running();
		recover_from_error();
	}
	PG_exception_stack = previous;
	stop_running();
	note_writes(XACT_EVENT_COMMIT, NULL);

	if (!IsTransactionOrTransactionBlock())
		pgstat_report_stat(true);
	ReportChangedGUCOptions();
	ReadyForQuery(whereToSendOutput);
}

/* How the names start of functions that change something without a transaction id to show for it. */
static const char *const telling_functions[] = {
	"nextval", "setval", "setseed", "set_config", "pg_advisory_", "pg_try_advisory_",
	"pg_create_", "pg_copy_", "pg_drop_", "pg_replication_slot_advance", "pg_backup_",
	"pg_switch_wal", "pg_stat_reset"
};

/* Finds what writes or locks; what other functions do only shows in wyq_wrote(). */
static bool
has_side_effects(Node *node, void *context)
{
	if (node == NULL)
		return false;
	switch (nodeTag(node))
	{
		case T_IntoClause:
		case T_LockingClause:
		case T_InsertStmt:
		case T_UpdateStmt:
		case T_DeleteStmt:
		case T_MergeStmt:
			return true;
		case T_FuncCall:
			{
				const char *name = strVal(llast(((FuncCall *) node)->funcname));

				for (int i = 0; i < lengthof(telling_functions); i++)
				{
					if (strncmp(name, telling_functions[i], strlen(telling_functions[i])) == 0)
						return true;
				}
			}
			break;
		default:
			break;
	}
	return raw_expression_tree_walker(node, has_side_effects, context);
}

static bool
changes_nothing(Node *statement)
{
	ListCell   *cell;

	switch (nodeTag(statement))
	{
		case T_SelectStmt:
			return !has_side_effects(statement, NULL);
		case T_VariableShowStmt:
			return true;
		case T_ExplainStmt:
			foreach(cell, ((ExplainStmt *) statement)->options)
			{
				DefElem    *option = lfirst(cell);

				if (strcmp(option->defname, "analyze") == 0 && defGetBoolean(option))
					return changes_nothing(((ExplainStmt *) statement)->query);
			}
			return true;
		default:
			return false;
	}
}

/*
 * Lists the statements in `sql`: where each starts, its length in bytes, or 0 to
 * the end, and whether running it again would give the same. SQL that Postgres
 * can't parse is one statement, whose run then reports the error.
 */
EXPORTED void
wyq_split(const char *sql)
{
	sigjmp_buf	on_error;
	sigjmp_buf *previous = PG_exception_stack;
	int32_t		depth = wyq_depth();
	bool		parsed = true;

	start_running();

	whereToSendOutput = DestNone;
	statements.length = 0;
	MemoryContextSwitchTo(MessageContext);
	MemoryContextReset(MessageContext);
	if (sigsetjmp(on_error, 1) == 0)
	{
		ListCell   *cell;

		PG_exception_stack = &on_error;
		foreach(cell, raw_parser(sql, RAW_PARSE_DEFAULT))
		{
			RawStmt    *statement = lfirst_node(RawStmt, cell);

			output_format(&statements, "%s[%d,%d,%s]", statements.length == 0 ? "" : ",",
						  statement->stmt_location, statement->stmt_len,
						  changes_nothing(statement->stmt) ? "true" : "false");
		}
	}
	else
	{
		wyq_setjmp(depth, 1);
		error_context_stack = NULL;
		parsed = false;
	}
	PG_exception_stack = previous;
	stop_running();
	if (!parsed)
	{
		MemoryContextSwitchTo(MessageContext);
		FlushErrorState();
		statements.length = 0;
		output_format(&statements, "[0,0,false]");
	}
	whereToSendOutput = DestRemote;
}

EXPORTED const char *
wyq_statements(void)
{
	return statements.data;
}

EXPORTED uint32_t
wyq_statements_length(void)
{
	return statements.length;
}

/* Whether the last run wrote anything, be it from inside a function. */
EXPORTED int
wyq_wrote(void)
{
	return wrote;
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

static void
write_output(int number, const char *suffix, const Output *output)
{
	char		path[MAXPGPATH];
	FILE	   *file;

	snprintf(path, sizeof(path), "%s/%d.%s", getenv("WYQ_OUTPUT"), number, suffix);
	file = fopen(path, "wb");
	if (file == NULL || fwrite(output->data, 1, output->length, file) != output->length)
		elog(FATAL, "could not write \"%s\": %m", path);
	fclose(file);
}

/*
 * The native build, which src/verify uses, runs each query of the file that
 * WYQ_SERVE names and exits. Queries end with a 0x1e byte; one that starts with
 * a 0x01 byte is recorded.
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
				RUN_COUNTING_ROWS | (recorded ? RUN_RECORDED : 0));
		write_output(number, "plans", &plans);
		write_output(number, "reply", &reply);
		number++;
		resetStringInfo(&query);
	}
	fclose(file);

	/* Leave at once: what the server does to shut down isn't part of any query. */
	_exit(0);
}

#endif
