/* Entry points for Postgres' functions; InstrumentUnit.ts calls them by name. */
#ifndef WYQ_PROBES_H
#define WYQ_PROBES_H

#include "nodes/pathnodes.h"

extern void wyq_probes_reset(void);
extern void wyq_after_build_simple_rel(RelOptInfo *result, PlannerInfo *root, int relid,
									   RelOptInfo *parent);
extern void wyq_after_fetch_upper_rel(RelOptInfo *result, PlannerInfo *root,
									  UpperRelationKind kind, Relids relids);
extern void wyq_before_add_path(RelOptInfo *rel, Path *path);
extern void wyq_after_add_path(RelOptInfo *rel, Path *path);
extern void wyq_after_set_cheapest(RelOptInfo *rel);

#endif
