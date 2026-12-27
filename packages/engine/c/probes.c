/*
 * Reads planner structures that the generic trace can't describe.
 *
 * InstrumentUnit.ts calls each function here when the Postgres function it is
 * named after starts or returns. Probes only read Postgres' own structs, with
 * recording paused, so they add nothing to the trace but what they report.
 */
#include "postgres.h"

#include "nodes/pathnodes.h"
#include "parser/parsetree.h"
#include "utils/rel.h"
#include "utils/relcache.h"

#include "probes.h"
#include "trace.h"

/* SYNC: packages/trace/src/Probe.ts reads these kinds. */
enum
{
	PROBE_PLANNER_REL = 1,		/* JSON: something the planner builds paths for */
	PROBE_PATH = 2,				/* JSON: a path offered to the planner */
	PROBE_PATHS_KEPT = 3,		/* JSON: the paths still in the running */
	PROBE_CHEAPEST = 4			/* JSON: the cheapest path of a relation */
};

#define MAX_TEXT 8192
#define MAX_PATH_REPORTS 6000

static char report[MAX_TEXT];
static int	report_length;
static int	path_reports;

/* The path that add_path() is looking at, if its arrival was reported. */
static Path *offered;

void
wtpg_probes_reset(void)
{
	path_reports = 0;
	offered = NULL;
}

static void
append(const char *format,...) pg_attribute_printf(1, 2);

static void
append(const char *format,...)
{
	va_list		arguments;
	int			written;

	va_start(arguments, format);
	written = vsnprintf(report + report_length, MAX_TEXT - report_length, format, arguments);
	va_end(arguments);
	if (written > 0)
		report_length = Min(report_length + written, MAX_TEXT - 1);
}

static void
append_string(const char *value)
{
	append("\"");
	for (const char *c = value; *c != '\0'; c++)
	{
		if (*c == '"' || *c == '\\')
			append("\\%c", *c);
		else if ((unsigned char) *c < 0x20)
			append("\\u%04x", *c);
		else
			append("%c", *c);
	}
	append("\"");
}

static void
report_text(uint32_t kind)
{
	uint32_t	words[MAX_TEXT / sizeof(uint32_t) + 1];
	uint32_t	count = (report_length + sizeof(uint32_t)) / sizeof(uint32_t);

	memset(words, 0, count * sizeof(uint32_t));
	memcpy(words, report, report_length);
	wtpg_trace_probe(kind, words, count);
}

static void
append_relids(Relids relids)
{
	int			member = -1;
	bool		first = true;

	append("[");
	while ((member = bms_next_member(relids, member)) >= 0)
	{
		append(first ? "%d" : ",%d", member);
		first = false;
	}
	append("]");
}

void
wtpg_after_build_simple_rel(RelOptInfo *result, PlannerInfo *root, int relid, RelOptInfo *parent)
{
	int			recording = wtpg_recording;
	RangeTblEntry *entry;

	if (!recording)
		return;
	wtpg_recording = 0;
	entry = root->simple_rte_array[relid];
	report_length = 0;
	append("{\"rel\":%zu,\"relids\":[%d],\"alias\":", (size_t) result, relid);
	append_string(entry->eref != NULL ? entry->eref->aliasname : "");
	append(",\"rows\":%.17g,\"pages\":%u,\"tuples\":%.17g}", result->rows, result->pages,
		   result->tuples);
	report_text(PROBE_PLANNER_REL);
	wtpg_recording = recording;
}

void
wtpg_after_fetch_upper_rel(RelOptInfo *result, PlannerInfo *root, UpperRelationKind kind,
						  Relids relids)
{
	int			recording = wtpg_recording;

	if (!recording || result->pathlist != NIL)
		return;
	wtpg_recording = 0;
	report_length = 0;
	append("{\"rel\":%zu,\"relids\":", (size_t) result);
	append_relids(relids);
	append(",\"upper\":%d}", kind);
	report_text(PROBE_PLANNER_REL);
	wtpg_recording = recording;
}

static void
append_index(IndexOptInfo *info)
{
	Relation	index = RelationIdGetRelation(info->indexoid);

	if (index == NULL)
		return;
	append(",\"index\":");
	append_string(RelationGetRelationName(index));
	RelationClose(index);
}

static void
append_path(RelOptInfo *rel, Path *path)
{
	append("{\"rel\":%zu,\"path\":%zu,\"tag\":%d,\"plan\":%d,\"relids\":", (size_t) rel,
		   (size_t) path, nodeTag(path), path->pathtype);
	append_relids(rel->relids);
	append(",\"kind\":%d,\"disabled\":%d,\"startup\":%.17g,\"total\":%.17g,\"rows\":%.17g,"
		   "\"sorted\":%d", rel->reloptkind, path->disabled_nodes, path->startup_cost,
		   path->total_cost, path->rows, list_length(path->pathkeys));
	if (path->param_info != NULL)
	{
		append(",\"needs\":");
		append_relids(path->param_info->ppi_req_outer);
	}
	switch (nodeTag(path))
	{
		case T_IndexPath:
			append_index(((IndexPath *) path)->indexinfo);
			break;
		case T_BitmapHeapPath:
			{
				Path	   *source = ((BitmapHeapPath *) path)->bitmapqual;

				if (IsA(source, IndexPath))
					append_index(((IndexPath *) source)->indexinfo);
			}
			break;
		case T_AggPath:
			append(",\"strategy\":%d", ((AggPath *) path)->aggstrategy);
			break;
		case T_NestPath:
		case T_MergePath:
		case T_HashPath:
			append(",\"join\":%d", ((JoinPath *) path)->jointype);
			break;
		default:
			break;
	}
	append("}");
}

void
wtpg_before_add_path(RelOptInfo *rel, Path *path)
{
	int			recording = wtpg_recording;

	if (!recording || path_reports >= MAX_PATH_REPORTS)
		return;
	path_reports++;
	offered = path;
	wtpg_recording = 0;
	report_length = 0;
	append_path(rel, path);
	report_text(PROBE_PATH);
	wtpg_recording = recording;
}

void
wtpg_after_add_path(RelOptInfo *rel, Path *path)
{
	int			recording = wtpg_recording;
	ListCell   *cell;
	bool		first = true;

	if (!recording || offered != path)
		return;
	offered = NULL;
	wtpg_recording = 0;
	report_length = 0;
	append("{\"rel\":%zu,\"path\":%zu,\"kept\":[", (size_t) rel, (size_t) path);
	foreach(cell, rel->pathlist)
	{
		append(first ? "%zu" : ",%zu", (size_t) lfirst(cell));
		first = false;
	}
	append("]}");
	report_text(PROBE_PATHS_KEPT);
	wtpg_recording = recording;
}

void
wtpg_after_set_cheapest(RelOptInfo *rel)
{
	int			recording = wtpg_recording;

	if (!recording)
		return;
	wtpg_recording = 0;
	report_length = 0;
	append("{\"rel\":%zu,\"total\":%zu,\"startup\":%zu,\"rows\":%.17g}", (size_t) rel,
		   (size_t) rel->cheapest_total_path, (size_t) rel->cheapest_startup_path, rel->rows);
	report_text(PROBE_CHEAPEST);
	wtpg_recording = recording;
}
