/* Entry points for Postgres' functions; InstrumentUnit.ts calls them by name. */
#ifndef WTPG_PROBES_H
#define WTPG_PROBES_H

#include "nodes/pathnodes.h"

extern void wtpg_probes_reset(void);
extern void wtpg_after_build_simple_rel(RelOptInfo *result, PlannerInfo *root, int relid,
									   RelOptInfo *parent);
extern void wtpg_after_fetch_upper_rel(RelOptInfo *result, PlannerInfo *root,
									  UpperRelationKind kind, Relids relids);
extern void wtpg_before_add_path(RelOptInfo *rel, Path *path);
extern void wtpg_after_add_path(RelOptInfo *rel, Path *path);
extern void wtpg_after_set_cheapest(RelOptInfo *rel);

#endif
