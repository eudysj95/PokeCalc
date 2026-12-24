// PokeCalc — active team hook
// The calculator works against one "active" team: its icon row shows the
// member slots and the switcher changes which team that is. The choice is
// remembered across launches in the settings table.

import { useCallback, useEffect, useState } from 'react';
import { listTeams, subscribeTeamsChanges, type Team } from '../../storage/teams';
import { getSetting, setSetting, SETTING_LAST_TEAM_ID } from '../../storage/settings';

export interface ActiveTeamState {
  /** All teams, newest first. */
  teams: Team[];
  /** Team shown in the icon row, or null when none exists. */
  activeTeam: Team | null;
  /** Switch the active team and remember the choice. */
  selectTeam: (teamId: number) => void;
}

export function useActiveTeam(): ActiveTeamState {
  const [teams, setTeams] = useState<Team[]>([]);
  const [activeTeamId, setActiveTeamId] = useState<number | null>(null);

  useEffect(() => {
    const load = () => {
      const loaded = listTeams();
      setTeams(loaded);
      // Keep the current team when it still exists; otherwise fall back to the
      // remembered one, then to the first team, then to none.
      setActiveTeamId((current) => {
        if (current !== null && loaded.some((t) => t.id === current)) return current;
        const raw = getSetting(SETTING_LAST_TEAM_ID);
        const remembered = raw === null ? null : Number(raw);
        if (remembered !== null && loaded.some((t) => t.id === remembered)) return remembered;
        return loaded.length > 0 ? loaded[0].id : null;
      });
    };
    load();
    // Refresh when the Equipos tab (or the switcher) writes a team.
    return subscribeTeamsChanges(load);
  }, []);

  const selectTeam = useCallback((teamId: number) => {
    setActiveTeamId(teamId);
    setSetting(SETTING_LAST_TEAM_ID, String(teamId));
  }, []);

  const activeTeam = teams.find((t) => t.id === activeTeamId) ?? null;

  return { teams, activeTeam, selectTeam };
}
