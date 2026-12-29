import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import {showAppAlert} from '../../components/AppNoticeHost';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as authApi from '../../services/api/authApi';
import * as sessionApi from '../../services/api/sessionApi';
import * as statsApi from '../../services/api/statsApi';
import { printReportImages, shareReportImages } from '../../native/reportSharing';
import { getEditableMatchPlayers } from './editMatchStatsModel';
import PostSessionVotingModal from './PostSessionVotingModal';
import SessionAdminPanel from './SessionAdminPanel';
import {attendanceIds,sessionDateLabel,sessionTitle} from './sessionAdminModel';

// Reads the app's active theme (set on <body> by SettingsContext, see
// src/styles/themes/index.css) so generated report images match whatever
// theme/colors the app is currently using, instead of a fixed hardcoded look.
const getReportTheme = () => {
  const styles = getComputedStyle(document.body);
  const readVar = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
  return {
    accent: readVar('--theme-accent', '#FBBF24'),
    accentRgb: readVar('--theme-accent-rgb', '251, 191, 36'),
    surface: readVar('--theme-bg-alt', '#111111'),
    surfaceSoft: readVar('--theme-bg', '#0a0a0a'),
    border: '#3f3f46',
    textPrimary: '#f8fafc',
    textSecondary: '#d1d5db',
    textMuted: '#9ca3af',
  };
};

const SessionReportDetail = ({ session, onBack, isAdmin = false, onEditMatch, players = [], onSaveAdmin, initialVoting = false, t = (s) => s }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

  const [matchesDetails, setMatchesDetails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isVotingOpen, setIsVotingOpen] = useState(false);
  const [feedback, setFeedback] = useState([]);
  const [feedbackLoaded,setFeedbackLoaded]=useState(false);
  const autoOpened=useRef(false);
  const [nowTimestamp, setNowTimestamp] = useState(() => Date.now());

  useEffect(() => {
    const fetchMatches = async () => {
      try {
        setLoading(true);
        const matchesData = await sessionApi.getSessionMatches({
          session,
          groupId: session?.groupId,
        });
        setMatchesDetails(matchesData);
      } catch (error) {
        console.error('Erro ao buscar detalhes das partidas:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchMatches();
  }, [session?.id, session?.groupId, session?.matchIds, session?.matches, session?.statsRevision]);

  // Carrega feedback (notas e MVP) dos membros
  useEffect(() => {
    if (!session?.groupId || !session?.id) return;
    try {
      const unsub = sessionApi.subscribeToSessionFeedback({
        groupId: session.groupId,
        sessionId: session.id,
        onChange: entries=>{setFeedback(entries);setFeedbackLoaded(true);},
      });
      return () => unsub();
    } catch (e) { console.error('Erro ao carregar feedback da sessão:', e); }
  }, [session?.groupId, session?.id]);
  useEffect(() => {
    const tick = () => setNowTimestamp(Date.now());
    const intervalId = setInterval(tick, 60000);
    window.addEventListener("focus",tick);window.addEventListener("pageshow",tick);document.addEventListener("visibilitychange",tick);
    return () => {clearInterval(intervalId);window.removeEventListener("focus",tick);window.removeEventListener("pageshow",tick);document.removeEventListener("visibilitychange",tick);};
  }, []);

  const currentUserUid = authApi.getAuthenticatedUserUid();

  const hasCurrentUserVoted = useMemo(() => {
    if (!currentUserUid) return false;
    return feedback.some(entry => entry?.id === currentUserUid);
  }, [feedback, currentUserUid]);

  const calculatedStats = useMemo(() => {
    const result = {};
    const hasMatches = Array.isArray(matchesDetails) && matchesDetails.length > 0;

    // Returns name only if it's a valid non-empty non-'Desconhecido' string
    const validName = (n) => (typeof n === 'string' && n.trim() && n !== 'Desconhecido') ? n.trim() : null;

    const ensureEntry = (id) => {
      if (!id) return;
      if (!result[id]) result[id] = { id, name: 'Desconhecido', wins: 0, draws: 0, losses: 0, goals: 0, ownGoals: 0, assists: 0, dribbles: 0, tackles: 0, saves: 0, failures: 0 };
      return result[id];
    };

    // Apply a name to an existing or new entry, only if it's better than what we have
    const applyName = (id, name) => {
      const safe = validName(name);
      if (!safe) return;
      const entry = ensureEntry(id);
      if (entry && (!entry.name || entry.name === 'Desconhecido')) entry.name = safe;
    };

    // 1. Seed session.players using session.stats as name source (stats have saved names)
    if (!hasMatches && Array.isArray(session?.players)) {
      session.players.forEach((pid) => {
        if (!pid) return;
        ensureEntry(pid);
        applyName(pid, session?.stats?.[pid]?.name);
      });
    }

    // 2. Seed from match teams — strongest name source, always correct
    matchesDetails.forEach((m) => {
      (m?.teams?.teamA || []).forEach((p) => { ensureEntry(p?.id); applyName(p?.id, p?.name); });
      (m?.teams?.teamB || []).forEach((p) => { ensureEntry(p?.id); applyName(p?.id, p?.name); });
    });

    // 3. If no matches were loaded, fall back to session.stats snapshot
    if (!hasMatches && session?.stats && typeof session.stats === 'object') {
      Object.entries(session.stats).forEach(([pid, s]) => {
        ensureEntry(pid);
        applyName(pid, s?.name);
        const e = result[pid];
        if (!e) return;
        e.wins += Number(s?.wins || 0);
        e.draws += Number(s?.draws || 0);
        e.losses += Number(s?.losses || 0);
        e.goals += Number(s?.goals || 0);
        e.ownGoals += Number(s?.ownGoals || 0);
        e.assists += Number(s?.assists || 0);
        e.dribbles += Number(s?.dribbles || 0);
        e.tackles += Number(s?.tackles || 0);
        e.saves += Number(s?.saves || 0);
        e.failures += Number(s?.failures || 0);
      });
    }

    // 4. Accumulate per-match stats
    matchesDetails.forEach((match) => {
      const teamA = match?.teams?.teamA || [];
      const teamB = match?.teams?.teamB || [];
      const teamAIds = Array.from(new Set(teamA.map((p) => p?.id).filter(Boolean)));
      const teamBIds = Array.from(new Set(teamB.map((p) => p?.id).filter(Boolean)));
      const allPlayers = [...teamA, ...teamB];
      const roster = getEditableMatchPlayers(match);
      const allowed = new Set(roster.map(p => p.id));
      roster.forEach(p => { ensureEntry(p.id); applyName(p.id,p.name); });
      const pstats = Object.fromEntries(Object.entries(match?.playerStats || {}).filter(([id]) => allowed.has(id)));

      // Seed any player in pstats who isn't in result yet, and fix Desconhecido names
      Object.keys(pstats).forEach((pid) => {
        if (!pid) return;
        const nameInMatch = allPlayers.find((p) => p?.id === pid)?.name;
        const bestName = validName(nameInMatch) || validName(pstats[pid]?.name);
        ensureEntry(pid);
        applyName(pid, bestName);
      });

      // W/D/L
      const resultsPerPlayer = match?.resultsPerPlayer;
      if (resultsPerPlayer && typeof resultsPerPlayer === 'object') {
        Object.entries(resultsPerPlayer).forEach(([pid, res]) => {
          if (!result[pid]) return;
          if (res === 'win') result[pid].wins += 1;
          else if (res === 'loss') result[pid].losses += 1;
          else result[pid].draws += 1;
        });
      } else {
        const scoreA = Number(match?.score?.teamA);
        const scoreB = Number(match?.score?.teamB);
        if (Number.isFinite(scoreA) && Number.isFinite(scoreB)) {
          if (scoreA > scoreB) {
            teamAIds.forEach((id) => { if (result[id]) result[id].wins += 1; });
            teamBIds.forEach((id) => { if (result[id]) result[id].losses += 1; });
          } else if (scoreB > scoreA) {
            teamBIds.forEach((id) => { if (result[id]) result[id].wins += 1; });
            teamAIds.forEach((id) => { if (result[id]) result[id].losses += 1; });
          } else {
            teamAIds.forEach((id) => { if (result[id]) result[id].draws += 1; });
            teamBIds.forEach((id) => { if (result[id]) result[id].draws += 1; });
          }
        } else {
          teamAIds.forEach((id) => { if (result[id]) result[id].draws += 1; });
          teamBIds.forEach((id) => { if (result[id]) result[id].draws += 1; });
        }
      }

      // Individual stats
      if (Object.keys(pstats).length > 0) {
        Object.entries(pstats).forEach(([pid, ps]) => {
          if (!result[pid]) return;
          // Use match team name or playerStats name as last-resort name fix
          const nameInMatch = allPlayers.find((p) => p?.id === pid)?.name;
          applyName(pid, validName(nameInMatch) || validName(ps?.name));
          result[pid].goals     += Number(ps?.goals     || 0);
          result[pid].ownGoals  += Number(ps?.ownGoals  || 0);
          result[pid].assists   += Number(ps?.assists   || 0);
          result[pid].dribbles  += Number(ps?.dribbles  || 0);
          result[pid].tackles   += Number(ps?.tackles   || 0);
          result[pid].saves     += Number(ps?.saves     || 0);
          result[pid].failures  += Number(ps?.failures  || 0);
        });
      } else {
        const events = Array.isArray(match?.events) ? match.events : [];
        events.forEach((ev) => {
          const pid = ev?.playerId;
          if (!pid || !result[pid]) return;
          const nameInMatch = allPlayers.find((p) => p?.id === pid)?.name;
          applyName(pid, nameInMatch);
          switch (ev?.type) {
            case 'goal':    result[pid].goals    += 1; break;
            case 'ownGoal': result[pid].ownGoals += 1; break;
            case 'assist':  result[pid].assists  += 1; break;
            case 'dribble': result[pid].dribbles += 1; break;
            case 'tackle':  result[pid].tackles  += 1; break;
            case 'save':    result[pid].saves    += 1; break;
            case 'failure': result[pid].failures += 1; break;
            default: break;
          }
        });
      }
    });

    // Remove entries that still have no name and no stats (e.g. waiting-queue players who never played)
    const hasAnyStats = (p) => p.wins > 0 || p.draws > 0 || p.losses > 0 || p.goals > 0 || p.assists > 0 || p.dribbles > 0 || p.tackles > 0 || p.saves > 0 || p.failures > 0;

    return Object.values(result)
      .filter((p) => p.name !== 'Desconhecido' || hasAnyStats(p))
      .sort((a, b) => (b.wins - a.wins) || (b.goals - a.goals) || (b.assists - a.assists));
  }, [session?.players, session?.stats, matchesDetails]);

  const sessionDate = sessionDateLabel(session);

  const participants = useMemo(() => {
    const map = new Map();
    matchesDetails.forEach(m => {
      (m?.teams?.teamA || []).forEach(p => { if (p?.id) map.set(p.id, p); });
      (m?.teams?.teamB || []).forEach(p => { if (p?.id) map.set(p.id, p); });
    });
    return Array.from(map.values());
  }, [matchesDetails]);

  // Agrega médias das notas e MVP consolidado
  const votingSummary = useMemo(() => {
    const sum = {}; const cnt = {}; const mvpCounts = {};
    (feedback || []).forEach(fb => {
      const ratings = fb.ratings || {};
      Object.keys(ratings).forEach(pid => {
        const v = Number(ratings[pid]);
        if (participants.some(p => p.id === pid) && Number.isInteger(v) && v >= 1 && v <= 5 && pid !== fb.id) { sum[pid] = (sum[pid] || 0) + v; cnt[pid] = (cnt[pid] || 0) + 1; }
      });
      if (fb.mvp && fb.mvp !== fb.id && participants.some(p => p.id === fb.mvp)) mvpCounts[fb.mvp] = (mvpCounts[fb.mvp] || 0) + 1;
    });
    const avgList = Object.keys(sum).map(pid => {
      const pInfo = participants.find(p => p.id === pid);
      return { id: pid, name: pInfo?.name || pid, avg: sum[pid] / (cnt[pid] || 1), votes: cnt[pid] || 0 };
    }).sort((a,b) => (b.avg - a.avg) || (b.votes - a.votes));
    let topMvpIds = [];
    let topCount = 0;
    Object.entries(mvpCounts).forEach(([pid, c]) => {
      if (c > topCount) { topCount = c; topMvpIds = [pid]; }
      else if (c === topCount && c > 0) topMvpIds.push(pid);
    });
    const mvpNames = topMvpIds.map(id => participants.find(p => p.id === id)?.name || id);
    const mvpDetails = topMvpIds.map(id => participants.find(p => p.id === id)).filter(Boolean);
    const totalMvpVotes = Object.values(mvpCounts).reduce((a,b)=>a+b,0);
    return { avgList, mvpNames, mvpCounts, totalMvpVotes, mvpDetails };
  }, [feedback, participants]);

  const sessionReferenceDate = useMemo(() => {
    if (!session) return null;
    const parseDate = (value) => {
      if (!value) return null;
      const dateValue = new Date(value);
      if (Number.isNaN(dateValue.getTime())) return null;
      return dateValue;
    };

    if (session?.endedAt) {
      const parsed = parseDate(session.endedAt);
      if (parsed) return parsed;
    }
    if (session?.date?.seconds) {
      return new Date(session.date.seconds * 1000);
    }
    if (session?.date instanceof Date && !Number.isNaN(session.date.getTime())) {
      return session.date;
    }
    if (typeof session?.date === 'string') {
      const parsed = parseDate(session.date);
      if (parsed) return parsed;
    }

    if (Array.isArray(matchesDetails) && matchesDetails.length > 0) {
      const endedValues = matchesDetails
        .map((match) => parseDate(match?.endedAt))
        .filter(Boolean)
        .map((date) => date.getTime());
      if (endedValues.length > 0) {
        return new Date(Math.max(...endedValues));
      }
    }
    return null;
  }, [session, matchesDetails]);

  const votingDeadline = useMemo(() => {
    if (!sessionReferenceDate) return null;
    return new Date(sessionReferenceDate.getTime() + 24 * 60 * 60 * 1000);
  }, [sessionReferenceDate]);

  const isVotingDeadlinePassed = useMemo(() => {
    if (!votingDeadline) return false;
    return nowTimestamp > votingDeadline.getTime();
  }, [votingDeadline, nowTimestamp]);

  useEffect(()=>{
    if(!initialVoting || autoOpened.current || loading || !feedbackLoaded) return;
    if(votingDeadline && Date.now()<votingDeadline.getTime() && !hasCurrentUserVoted && participants.some(p=>p.id===currentUserUid) && participants.some(p=>p.id!==currentUserUid)){
      autoOpened.current=true;
      setIsVotingOpen(true);
    }
  },[initialVoting,loading,feedbackLoaded,votingDeadline,hasCurrentUserVoted,participants,currentUserUid]);

  const handlePrintSessionReport = async () => {
    try {
      const htmlParts = [];
      htmlParts.push(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" />
        <title>Relatório da Sessão</title>
        <style>
          body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, 'Helvetica Neue', Arial, 'Noto Sans', 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol'; padding: 24px; }
          h1 { margin: 0 0 12px; }
          h2 { margin: 24px 0 8px; }
          table { border-collapse: collapse; width: 100%; margin: 8px 0 16px; }
          th, td { border: 1px solid #ddd; padding: 8px; font-size: 12px; }
          th { background: #f4f4f4; text-align: left; }
          .muted { color: #666; font-size: 12px; }
          .section { page-break-inside: avoid; margin-bottom: 18px; }
          @media print { button { display: none; } }
        </style></head><body>`);

      const titleDate = sessionDate || new Date().toLocaleDateString(uiLocale);
      htmlParts.push(`<h1>Relatório da sessão de ${titleDate}</h1>`);

      const matches = Array.isArray(matchesDetails) ? matchesDetails : [];
      htmlParts.push(`<div class="muted">Partidas: ${matches.length}</div>`);
      if (matches.length === 0) {
        htmlParts.push(`<p class="muted">Sem partidas registradas nesta sessão.</p>`);
      } else {
        // Tabela dos placares
        htmlParts.push(`<div class="section">`);
        htmlParts.push(`<table><thead><tr><th>#</th><th>Time A</th><th>Placar</th><th>Time B</th></tr></thead><tbody>`);
        matches.forEach((m, idx) => {
          let scoreA = Number(m?.score?.teamA);
          let scoreB = Number(m?.score?.teamB);
          if (!Number.isFinite(scoreA) || !Number.isFinite(scoreB)) {
            scoreA = 0; scoreB = 0;
            const ps = m?.playerStats || {};
            (m?.teams?.teamA || []).forEach(p => { scoreA += ps[p.id]?.goals || 0; });
            (m?.teams?.teamB || []).forEach(p => { scoreB += ps[p.id]?.goals || 0; });
          }
          const summarize = (ps) => {
            if (!ps) return '';
            const parts = [];
            if (Number(ps.goals)) parts.push(`G:${ps.goals}`);
            if (Number(ps.assists)) parts.push(`A:${ps.assists}`);
            if (Number(ps.tackles)) parts.push(`DSR:${ps.tackles}`);
            if (Number(ps.saves)) parts.push(`DEF:${ps.saves}`);
            if (Number(ps.dribbles)) parts.push(`DRB:${ps.dribbles}`);
            if (Number(ps.failures)) parts.push(`ERR:${ps.failures}`);
            if (Number(ps.ownGoals)) parts.push(`GC:${ps.ownGoals}`);
            return parts.length ? ` (${parts.join(', ')})` : '';
          };
          const psMap = m?.playerStats || {};
          const events = Array.isArray(m?.events) ? m.events : [];
          const deriveFromEvents = (pid) => {
            const base = { goals:0, assists:0, tackles:0, saves:0, dribbles:0, failures:0, ownGoals:0 };
            events.forEach(ev => {
              if (ev?.playerId !== pid) return;
              switch (ev.type) {
                case 'goal': base.goals += 1; break;
                case 'assist': base.assists += 1; break;
                case 'tackle': base.tackles += 1; break;
                case 'save': base.saves += 1; break;
                case 'dribble': base.dribbles += 1; break;
                case 'failure': base.failures += 1; break;
                case 'ownGoal': base.ownGoals += 1; break;
                default: break;
              }
            });
            return base;
          };
          const statFor = (pid) => psMap[pid] || deriveFromEvents(pid);
          const teamAList = (m?.teams?.teamA || []).map(p => {
            const name = p?.name || '';
            const s = statFor(p?.id);
            return `${name}${summarize(s)}`;
          }).join(', ');
          const teamBList = (m?.teams?.teamB || []).map(p => {
            const name = p?.name || '';
            const s = statFor(p?.id);
            return `${name}${summarize(s)}`;
          }).join(', ');
          htmlParts.push(`<tr>
            <td>${idx + 1}</td>
            <td>${teamAList}</td>
            <td style="text-align:center; font-weight:600;">${scoreA} x ${scoreB}</td>
            <td>${teamBList}</td>
          </tr>`);
        });
        htmlParts.push(`</tbody></table>`);
        htmlParts.push(`</div>`);

        // Eventos por partida
        matches.forEach((m, idx) => {
          const events = Array.isArray(m?.events) ? m.events : [];
          if (events.length === 0) return;
          const rows = events.map(ev => {
            const minute = Math.max(Number(ev.minute || 0), 0);
            const teamLabel = ev.teamKey === 'teamA' ? 'Time A' : (ev.teamKey === 'teamB' ? 'Time B' : '');
            let desc = '';
            switch (ev.type) {
              case 'goal': desc = ev.assistName ? `${ev.playerName} marcou (assistencia de ${ev.assistName})` : `${ev.playerName} marcou`; break;
              case 'ownGoal': desc = `${ev.playerName} marcou contra`; break;
              case 'assist': desc = `${ev.playerName} registrou uma assistencia`; break;
              case 'dribble': desc = `${ev.playerName} realizou um drible`; break;
              case 'tackle': desc = `${ev.playerName} fez um desarme`; break;
              case 'failure': desc = `${ev.playerName} cometeu uma falha`; break;
              case 'save': desc = `${ev.playerName} fez uma defesa`; break;
              case 'substitution': desc = `${ev.playerOutName} saiu para ${ev.playerInName}`; break;
              default: desc = `${ev.playerName || ''} registrou ${ev.type}`; break;
            }
            return `<tr><td style="width:40px;text-align:center;">${minute}'</td><td style="width:80px;">${teamLabel}</td><td>${desc}</td></tr>`;
          }).join('');
          htmlParts.push(`<div class="section">`);
          htmlParts.push(`<h2>Eventos da partida #${idx + 1}</h2>`);
          htmlParts.push(`<table><thead><tr><th style="width:40px;">Min</th><th style="width:80px;">Time</th><th>Evento</th></tr></thead><tbody>${rows}</tbody></table>`);
          htmlParts.push(`</div>`);
        });
      }

      // Estatísticas agregadas por jogador (tabela)
      const playersAgg = Array.isArray(calculatedStats) ? calculatedStats : [];
      htmlParts.push(`<div class="section">`);
      htmlParts.push(`<h2>Estatísticas individuais</h2>`);
      if (playersAgg.length === 0) {
        htmlParts.push(`<p class="muted">Sem estatísticas registradas.</p>`);
      } else {
        htmlParts.push(`<table><thead><tr>
          <th>Jogador</th><th>V</th><th>E</th><th>D</th><th>Gols</th><th>Contra</th><th>Assist.</th><th>Dribles</th><th>Desarmes</th><th>Defesas</th><th>Falhas</th>
        </tr></thead><tbody>`);
        playersAgg.forEach(p => {
          htmlParts.push(`<tr>
            <td>${p.name || '-'}</td>
            <td style="text-align:center;">${p.wins || 0}</td>
            <td style="text-align:center;">${p.draws || 0}</td>
            <td style="text-align:center;">${p.losses || 0}</td>
            <td style="text-align:center;">${p.goals || 0}</td>
            <td style="text-align:center;">${p.ownGoals || 0}</td>
            <td style="text-align:center;">${p.assists || 0}</td>
            <td style="text-align:center;">${p.dribbles || 0}</td>
            <td style="text-align:center;">${p.tackles || 0}</td>
            <td style="text-align:center;">${p.saves || 0}</td>
            <td style="text-align:center;">${p.failures || 0}</td>
          </tr>`);
        });
        htmlParts.push(`</tbody></table>`);
      }
      htmlParts.push(`</div>`);

      htmlParts.push(`<div style="margin-top:24px;"><button onclick="window.print()">Imprimir</button></div>`);
      htmlParts.push(`</body></html>`);

      // Inside the Android app, window.print() has no effect (WebViews don't implement it),
      // so print the already-generated report image via the native Android print dialog instead.
      const reportImages = await generateReportImages({ returnDataUrl: true }).catch(() => null);
      if (reportImages?.combined) {
        const nativeResult = await printReportImages([{ filename: 'Relatorio da sessao', dataUrl: reportImages.combined }]);
        if (nativeResult) return;
      }

      const printWin = window.open('', '_blank');
      if (!printWin) { showAppAlert('Bloqueador de pop-up ativo. Permita pop-ups para imprimir.'); return; }
      printWin.document.open();
      printWin.document.write(htmlParts.join(''));
      printWin.document.close();
      printWin.focus();
      setTimeout(() => { try { printWin.print(); } catch {} }, 300);
    } catch (e) {
      console.error('Falha ao imprimir relatório da sessão:', e);
      showAppAlert('Não foi possível gerar o relatório da sessão.');
    }
  };

  const votingRemainingMs = useMemo(() => {
    if (!votingDeadline) return null;
    return Math.max(0, votingDeadline.getTime() - nowTimestamp);
  }, [votingDeadline, nowTimestamp]);

  const votingCountdownText = useMemo(() => {
    if (!votingDeadline) return null;
    if (isVotingDeadlinePassed) return 'Votacao encerrada';
    const totalMinutes = Math.ceil(votingRemainingMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours > 0) {
      return `Prazo para votar: ${hours}h ${minutes.toString().padStart(2, '0')}min`;
    }
    return `Prazo para votar: ${minutes}min`;
  }, [votingDeadline, isVotingDeadlinePassed, votingRemainingMs]);

  const handleSubmitVoting = async ({ ratings, mvpId }) => {
    try {
      if (isVotingDeadlinePassed) {
        showAppAlert('O prazo de 24 horas para votar foi encerrado.');
        setIsVotingOpen(false);
        return;
      }
      const uid = authApi.getAuthenticatedUserUid();
      if (!participants.some(p=>p.id===uid)) throw new Error('Somente participantes podem votar.');
      if (!uid) { showAppAlert('É necessário estar autenticado para votar.'); return; }
      if (!session?.groupId || !session?.id) { showAppAlert('Sessão inválida para votação.'); return; }
      if (hasCurrentUserVoted) {
        showAppAlert('Voce ja votou nesta sessao.');
        setIsVotingOpen(false);
        return;
      }
      const result = await sessionApi.submitFeedback({
        groupId: session.groupId,
        sessionId: session.id,
        userId: uid,
        ratings,
        mvpId,
      });
      if (result?.alreadyExists) {
        showAppAlert('Voce ja votou nesta sessao.');
        setIsVotingOpen(false);
        return;
      }
      if (session?.groupId) {
        try {
          await statsApi.applyRatingPenalties({ groupId: session.groupId, sessionId: session.id });
        } catch (penaltyError) {
          console.error('Falha ao aplicar penalidades de avaliacao:', penaltyError);
        }
      }

      setIsVotingOpen(false);
      showAppAlert('Voto enviado!');
    } catch (e) {
      console.error('Erro ao salvar voto:', e);
      throw e;
    }
  };
  
  const handleOpenVoting = () => {
    if (isVotingDeadlinePassed) {
      showAppAlert('O prazo de 24 horas para votar foi encerrado.');
      return;
    }
    if (!currentUserUid) {
      showAppAlert('É necessário estar autenticado para votar.');
      return;
    }
    if (hasCurrentUserVoted) {
      showAppAlert('Voce ja votou nesta sessao.');
      return;
    }
    setIsVotingOpen(true);
  };

  const shareReport = async () => {
    try {
      const images = await generateReportImages({ returnDataUrl: true });
      if (!images?.combined) {
        showAppAlert('Nao ha dados para compartilhar.');
        return;
      }

      const { method } = await shareReportImages({
        title: 'Relatorio da Sessao',
        text: `Relatorio da sessao ${sessionDate || ''}`,
        images: [{ filename: 'relatorio_sessao.png', dataUrl: images.combined }],
      });

      if (method === 'download') {
        showAppAlert('A imagem do relatorio foi baixada. Anexe-a manualmente no WhatsApp.');
      }
    } catch (e) {
      const isUserCancel = /cancel/i.test(e?.message || '');
      if (!isUserCancel) {
        console.error('Falha ao compartilhar:', e);
        showAppAlert(`Nao foi possivel compartilhar: ${e?.message || 'erro desconhecido'}`);
      }
    }
  };

  const generateReportImages = async ({ returnDataUrl = false } = {}) => {
    try {
      const theme = getReportTheme();
      const width = 1280;
      const pad = 48;
      const ratio = Math.min(2, window.devicePixelRatio || 1);

      const createContext = (height) => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        const ctx = canvas.getContext('2d');
        ctx.scale(ratio, ratio);
        ctx.fillStyle = theme.surface;
        ctx.fillRect(0, 0, width, height);
        const gradient = ctx.createRadialGradient(width / 2, 0, 0, width / 2, 0, width * 0.8);
        gradient.addColorStop(0, `rgba(${theme.accentRgb}, 0.12)`);
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        return { canvas, ctx };
      };

      const drawHeader = (ctx, subtitle) => {
        ctx.fillStyle = theme.textPrimary;
        ctx.font = 'bold 48px system-ui,Segoe UI,Arial';
        ctx.fillText('Relatorio da Sessão', pad, pad + 48);
        ctx.fillStyle = theme.textMuted;
        ctx.font = '22px system-ui,Segoe UI,Arial';
        if (sessionDate) ctx.fillText(sessionDate, pad, pad + 82);
        ctx.fillStyle = theme.accent;
        ctx.font = 'bold 32px system-ui,Segoe UI,Arial';
        ctx.fillText(subtitle, pad, pad + 128);
      };

      const tableHeaderGradient = (ctx, tableX, tableYStart, tableWidth) => {
        const gradient = ctx.createLinearGradient(tableX, tableYStart, tableX + tableWidth, tableYStart);
        gradient.addColorStop(0, `rgba(${theme.accentRgb}, 0.55)`);
        gradient.addColorStop(1, `rgba(${theme.accentRgb}, 0.18)`);
        return gradient;
      };

      const rowStripe = (index) => (index % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)');

      const statsRows = Math.max(calculatedStats.length, 1);
      const statsRowHeight = 56;
      const statsHeight = pad + 190 + statsRowHeight * (statsRows + 1);
      const { canvas: statsCanvas, ctx: statsCtx } = createContext(statsHeight);
      drawHeader(statsCtx, 'Desempenho dos jogadores');

      if (calculatedStats.length === 0) {
        statsCtx.fillStyle = theme.textSecondary;
        statsCtx.font = '20px system-ui,Segoe UI,Arial';
        statsCtx.fillText('Sem estatisticas registradas.', pad, pad + 232);
      } else {
        const columns = [
          { key: 'name', label: 'Jogador', width: 340, align: 'left' },
          { key: 'wins', label: 'V', width: 70, align: 'center' },
          { key: 'draws', label: 'E', width: 70, align: 'center' },
          { key: 'losses', label: 'D', width: 70, align: 'center' },
          { key: 'goals', label: 'G', width: 70, align: 'center' },
          { key: 'ownGoals', label: 'GC', width: 70, align: 'center' },
          { key: 'assists', label: 'A', width: 70, align: 'center' },
          { key: 'dribbles', label: 'Dr', width: 70, align: 'center' },
          { key: 'tackles', label: 'Ds', width: 70, align: 'center' },
          { key: 'saves', label: 'Df', width: 70, align: 'center' },
          { key: 'failures', label: 'F', width: 70, align: 'center' },
        ];

        const tableX = pad;
        const tableYStart = pad + 170;
        const tableWidth = columns.reduce((sum, col) => sum + col.width, 0);

        statsCtx.textBaseline = 'middle';
        statsCtx.fillStyle = tableHeaderGradient(statsCtx, tableX, tableYStart, tableWidth);
        statsCtx.fillRect(tableX, tableYStart, tableWidth, statsRowHeight);
        let currentX = tableX;
        statsCtx.font = 'bold 20px system-ui,Segoe UI,Arial';
        columns.forEach((col) => {
          if (col.align === 'left') {
            statsCtx.textAlign = 'left';
            statsCtx.fillStyle = theme.textPrimary;
            statsCtx.fillText(col.label, currentX + 18, tableYStart + statsRowHeight / 2);
          } else {
            statsCtx.textAlign = 'center';
            statsCtx.fillStyle = theme.textPrimary;
            statsCtx.fillText(col.label, currentX + col.width / 2, tableYStart + statsRowHeight / 2);
          }
          col.start = currentX;
          col.center = currentX + col.width / 2;
          currentX += col.width;
        });

        let rowY = tableYStart + statsRowHeight;
        calculatedStats.forEach((player, index) => {
          statsCtx.fillStyle = rowStripe(index);
          statsCtx.fillRect(tableX, rowY, tableWidth, statsRowHeight);

          statsCtx.textAlign = 'left';
          statsCtx.fillStyle = theme.textPrimary;
          statsCtx.font = 'bold 24px system-ui,Segoe UI,Arial';
          statsCtx.fillText(player.name || '-', columns[0].start + 18, rowY + statsRowHeight / 2);

          const values = [
            player.wins ?? 0,
            player.draws ?? 0,
            player.losses ?? 0,
            player.goals ?? 0,
            player.ownGoals ?? 0,
            player.assists ?? 0,
            player.dribbles ?? 0,
            player.tackles ?? 0,
            player.saves ?? 0,
            player.failures ?? 0,
          ];

          statsCtx.textAlign = 'center';
          statsCtx.font = 'bold 20px system-ui,Segoe UI,Arial';
          statsCtx.fillStyle = theme.textSecondary;
          values.forEach((value, idx) => {
            const column = columns[idx + 1];
            statsCtx.fillText(String(value), column.center, rowY + statsRowHeight / 2);
          });

          rowY += statsRowHeight;
        });
      }

      const avgRows = votingSummary?.avgList || [];
      const ratingsRows = Math.max(avgRows.length, 1);
      const ratingsRowHeight = 60;
      const ratingsHeight = pad + 240 + ratingsRowHeight * (ratingsRows + 1);
      const { canvas: ratingsCanvas, ctx: ratingsCtx } = createContext(ratingsHeight);
      drawHeader(ratingsCtx, 'Notas e destaques');

      const mvpLine = (votingSummary?.mvpNames?.length
        ? `MVP(s): ${votingSummary.mvpNames.join(', ')}`
        : 'MVP(s): Sem votos');
      ratingsCtx.fillStyle = theme.accent;
      ratingsCtx.font = 'bold 28px system-ui,Segoe UI,Arial';
      ratingsCtx.fillText(mvpLine, pad, pad + 172);
      ratingsCtx.fillStyle = theme.textSecondary;
      ratingsCtx.font = '20px system-ui,Segoe UI,Arial';
      const totalVotesText = `Total de votos: ${votingSummary?.totalMvpVotes || 0}`;
      ratingsCtx.fillText(totalVotesText, pad, pad + 206);

      ratingsCtx.textBaseline = 'middle';
      if (avgRows.length === 0) {
        ratingsCtx.fillStyle = theme.textSecondary;
        ratingsCtx.font = '20px system-ui,Segoe UI,Arial';
        ratingsCtx.fillText('Sem notas registradas.', pad, pad + 268);
      } else {
        const ratingColumns = [
          { key: 'name', label: 'Jogador', width: 440, align: 'left' },
          { key: 'avg', label: 'Media', width: 180, align: 'center' },
          { key: 'votes', label: 'Votos', width: 180, align: 'center' },
        ];
        const tableX = pad;
        const tableYStart = pad + 220;
        const tableWidth = ratingColumns.reduce((sum, col) => sum + col.width, 0);

        ratingsCtx.fillStyle = tableHeaderGradient(ratingsCtx, tableX, tableYStart, tableWidth);
        ratingsCtx.fillRect(tableX, tableYStart, tableWidth, ratingsRowHeight);
        let currentX = tableX;
        ratingsCtx.font = 'bold 20px system-ui,Segoe UI,Arial';
        ratingColumns.forEach((col) => {
          if (col.align === 'left') {
            ratingsCtx.textAlign = 'left';
            ratingsCtx.fillStyle = theme.textPrimary;
            ratingsCtx.fillText(col.label, currentX + 18, tableYStart + ratingsRowHeight / 2);
          } else {
            ratingsCtx.textAlign = 'center';
            ratingsCtx.fillStyle = theme.textPrimary;
            ratingsCtx.fillText(col.label, currentX + col.width / 2, tableYStart + ratingsRowHeight / 2);
          }
          col.start = currentX;
          col.center = currentX + col.width / 2;
          currentX += col.width;
        });

        let rowY = tableYStart + ratingsRowHeight;
        avgRows.forEach((row, index) => {
          ratingsCtx.fillStyle = rowStripe(index);
          ratingsCtx.fillRect(tableX, rowY, tableWidth, ratingsRowHeight);

          ratingsCtx.textAlign = 'left';
          ratingsCtx.fillStyle = theme.textPrimary;
          ratingsCtx.font = 'bold 24px system-ui,Segoe UI,Arial';
          ratingsCtx.fillText(row.name || '-', ratingColumns[0].start + 18, rowY + ratingsRowHeight / 2);

          ratingsCtx.textAlign = 'center';
          ratingsCtx.font = 'bold 22px system-ui,Segoe UI,Arial';
          ratingsCtx.fillStyle = theme.accent;
          const avgText = Number(row.avg ?? 0).toFixed(1);
          ratingsCtx.fillText(avgText, ratingColumns[1].center, rowY + ratingsRowHeight / 2);
          ratingsCtx.fillStyle = theme.textSecondary;
          ratingsCtx.fillText(String(row.votes ?? 0), ratingColumns[2].center, rowY + ratingsRowHeight / 2);

          rowY += ratingsRowHeight;
        });
      }

      // Stitch both sections into a single tall image: one cohesive report to
      // share/print/save, instead of two separate files the user has to juggle.
      const gap = 32;
      const combinedCanvas = document.createElement('canvas');
      combinedCanvas.width = Math.round(width * ratio);
      combinedCanvas.height = Math.round((statsHeight + gap + ratingsHeight) * ratio);
      const combinedCtx = combinedCanvas.getContext('2d');
      combinedCtx.fillStyle = theme.surfaceSoft;
      combinedCtx.fillRect(0, 0, combinedCanvas.width, combinedCanvas.height);
      combinedCtx.drawImage(statsCanvas, 0, 0);
      combinedCtx.drawImage(ratingsCanvas, 0, Math.round((statsHeight + gap) * ratio));

      const combinedUrl = combinedCanvas.toDataURL('image/png');
      const data = { combined: combinedUrl };

      if (!returnDataUrl) {
        const link = document.createElement('a');
        link.href = combinedUrl;
        link.download = 'relatorio_sessao.png';
        link.click();
      }

      return data;
    } catch (e) {
      console.error('Falha ao gerar imagens:', e);
      showAppAlert('Nao foi possivel gerar as imagens do relatorio.');
      return {};
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-gray-600 bg-[#1c1c1c] p-4 sm:p-8 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.06),transparent_55%)]" />
      <div className="relative space-y-10">
      <header className="text-center space-y-3">
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-yellow-400">{sessionTitle(session)}</h2>
        <p className="text-lg text-gray-300">{sessionDate}{session.location?' · '+session.location:''}</p><p className="text-sm text-gray-400">{attendanceIds(session).length}{" "+tr("presentes ·")+" "}{matchesDetails.length}{" "+tr("partidas")}</p>
      </header>

      {isAdmin&&onSaveAdmin&&<SessionAdminPanel session={session} players={players} matches={matchesDetails} loading={loading} onEditMatch={onEditMatch} onSave={onSaveAdmin} onLoadContext={()=>sessionApi.getSessionAdminContext({groupId:session.groupId,sessionId:session.id})}/>}
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button
          onClick={handleOpenVoting}
          disabled={loading || isVotingDeadlinePassed || hasCurrentUserVoted || !participants.some(p=>p.id===currentUserUid)}
          className="rounded-lg bg-yellow-400 hover:bg-yellow-300 px-5 py-2 font-semibold text-black shadow-lg transition-colors disabled:opacity-60 active:scale-95"
        >{tr("Votar")}</button>
        {votingCountdownText && (
          <p className="w-full text-center text-xs text-gray-300">{votingCountdownText}{votingDeadline && !isVotingDeadlinePassed ? ` (encerra em ${votingDeadline.toLocaleString(uiLocale)})` : ''}</p>
        )}
        {hasCurrentUserVoted && (
          <p className="w-full text-center text-xs text-gray-300">{tr("Voce ja votou nesta sessao.")}</p>
        )}
        <button
          onClick={shareReport}
          disabled={loading}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-yellow-400 hover:bg-yellow-300 text-black shadow-lg transition-transform hover:-translate-y-0.5 disabled:opacity-60 active:scale-95"
          aria-label={tr("Compartilhar relatorio")}
        >
          <span className="sr-only">{tr("Compartilhar relatorio")}</span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-6 w-6"
            aria-hidden="true"
          >
            <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" />
            <path d="m16 6-4-4-4 4" />
            <path d="M12 2v13" />
          </svg>
        </button>
      </div>

      {loading ? (
        <div className="text-center text-gray-300">{tr("Carregando estatisticas...")}</div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rdp-legacy-page relative overflow-hidden p-4 sm:p-5 space-y-4">
            <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-yellow-400 to-transparent" />
            <h3 className="text-3xl font-bold text-white text-center">{tr("Estatisticas da partida")}</h3>
            {calculatedStats.length === 0 ? (
              <p className="text-center text-gray-300">{tr("Sem estatisticas registradas.")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[860px]">
                  <thead className="bg-gray-900 text-white uppercase text-sm">
                    <tr>
                      <th className="p-3 text-left">{tr("Jogador")}</th>
                      <th className="p-3 text-center">V</th>
                      <th className="p-3 text-center">E</th>
                      <th className="p-3 text-center">D</th>
                      <th className="p-3 text-center">{tr("Gols")}</th>
                      <th className="p-3 text-center">{tr("Contra")}</th>
                      <th className="p-3 text-center">{tr("Assist.")}</th>
                      <th className="p-3 text-center">{tr("Dribles")}</th>
                      <th className="p-3 text-center">{tr("Desarmes")}</th>
                      <th className="p-3 text-center">{tr("Defesas")}</th>
                      <th className="p-3 text-center">{tr("Falhas")}</th>
                    </tr>
                  </thead>
                  <tbody className="bg-gray-800/60">
                    {calculatedStats.map((player) => (
                      <tr key={player.id || player.name} className="border-b border-gray-700">
                        <td className="p-3 font-semibold text-lg text-white">{player.name}</td>
                        <td className="p-3 text-center text-emerald-300 font-bold">{player.wins ?? 0}</td>
                        <td className="p-3 text-center text-gray-200 font-bold">{player.draws ?? 0}</td>
                        <td className="p-3 text-center text-rose-300 font-bold">{player.losses ?? 0}</td>
                        <td className="p-3 text-center text-gray-200">{player.goals ?? 0}</td>
                        <td className="p-3 text-center text-red-300">{player.ownGoals ?? 0}</td>
                        <td className="p-3 text-center text-gray-200">{player.assists ?? 0}</td>
                        <td className="p-3 text-center text-gray-200">{player.dribbles ?? 0}</td>
                        <td className="p-3 text-center text-blue-300">{player.tackles ?? 0}</td>
                        <td className="p-3 text-center text-blue-300">{player.saves ?? 0}</td>
                        <td className="p-3 text-center text-orange-300">{player.failures ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rdp-legacy-page relative overflow-hidden p-4 sm:p-5 space-y-4">
            <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-yellow-400 to-transparent" />
            <h3 className="text-3xl font-bold text-white text-center">{tr("Notas dos jogadores")}</h3>
            <div className="text-center text-base text-gray-300 space-y-1">
              <div>
                <span className="text-gray-300">MVP(s): </span>
                <span className="font-bold text-yellow-400">
                  {votingSummary.mvpNames && votingSummary.mvpNames.length > 0 ? votingSummary.mvpNames.join(', ') : tr("Sem votos")}
                </span>
                {votingSummary.totalMvpVotes > 0 && (
                  <span className="text-gray-300"> ({votingSummary.totalMvpVotes}{" "+tr("voto(s))")}</span>
                )}
              </div>
            </div>
            {votingSummary.avgList && votingSummary.avgList.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[520px]">
                  <thead className="bg-gray-900 text-white uppercase text-sm">
                    <tr>
                      <th className="p-3 text-left">{tr("Jogador")}</th>
                      <th className="p-3 text-center">{tr("Media")}</th>
                      <th className="p-3 text-center">{tr("Votos")}</th>
                    </tr>
                  </thead>
                  <tbody className="bg-gray-800/60">
                    {votingSummary.avgList.map(row => (
                      <tr key={row.id} className="border-b border-gray-700">
                        <td className="p-3 font-semibold text-lg text-white">{row.name}</td>
                        <td className="p-3 text-center text-yellow-400">{row.avg.toFixed(1)}</td>
                        <td className="p-3 text-center text-gray-200">{row.votes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-center text-gray-300">{tr("Sem notas registradas.")}</p>
            )}
          </section>
        </div>
      )}

      {session.matchIds && session.matchIds.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-3xl font-bold text-white text-center">{tr("Resultados das partidas")}</h3>
          <div className="space-y-3 max-h-96 overflow-y-auto p-1">
            {loading ? (
              <p className="text-center text-gray-400">{tr("Carregando partidas...")}</p>
            ) : (
              matchesDetails.map((match, index) => {
                let scoreA = Number(match?.score?.teamA);
                let scoreB = Number(match?.score?.teamB);
                const playerStats = match?.playerStats || {};
                if (!Number.isFinite(scoreA) || !Number.isFinite(scoreB)) {
                  scoreA = 0; scoreB = 0;
                  (match?.teams?.teamA || []).forEach(p => {
                    const ps = playerStats[p.id] || {};
                    scoreA += ps.goals || 0;
                    scoreB += ps.ownGoals || 0;
                  });
                  (match?.teams?.teamB || []).forEach(p => {
                    const ps = playerStats[p.id] || {};
                    scoreB += ps.goals || 0;
                    scoreA += ps.ownGoals || 0;
                  });
                }

                const events = Array.isArray(match?.events) ? match.events : [];
                const teamLabel = (k) => (k === 'teamA' ? 'Time A' : k === 'teamB' ? 'Time B' : '');
                const describe = (ev) => {
                  switch (ev.type) {
                    case 'goal':
                      return ev.assistName
                        ? `${ev.playerName} ${t('marcou (assistencia de')} ${ev.assistName})`
                        : `${ev.playerName} ${t('marcou')}`;
                    case 'ownGoal':
                      return `${ev.playerName} ${t('marcou contra')}`;
                    case 'assist':
                      return `${ev.playerName} ${t('registrou uma assistencia')}`;
                    case 'dribble':
                      return `${ev.playerName} ${t('realizou um drible')}`;
                    case 'tackle':
                      return `${ev.playerName} ${t('fez um desarme')}`;
                    case 'failure':
                      return `${ev.playerName} ${t('cometeu uma falha')}`;
                    case 'save':
                      return `${ev.playerName} ${t('fez uma defesa')}`;
                    case 'substitution':
                      return `${ev.playerOutName} ${t('saiu para')} ${ev.playerInName}`;
                    default:
                      return `${ev.playerName || ''} ${t('registrou')} ${ev.type}`;
                  }
                };
                const summarize = (ps) => {
                  if (!ps) return '';
                  const parts = [];
                  if (Number(ps.goals)) parts.push(`G:${ps.goals}`);
                  if (Number(ps.assists)) parts.push(`A:${ps.assists}`);
                  if (Number(ps.tackles)) parts.push(`DSR:${ps.tackles}`);
                  if (Number(ps.saves)) parts.push(`DEF:${ps.saves}`);
                  if (Number(ps.dribbles)) parts.push(`DRB:${ps.dribbles}`);
                  if (Number(ps.failures)) parts.push(`ERR:${ps.failures}`);
                  if (Number(ps.ownGoals)) parts.push(`GC:${ps.ownGoals}`);
                  return parts.length ? ` (${parts.join(', ')})` : '';
                };
                const deriveFromEvents = (pid) => {
                  const base = { goals:0, assists:0, tackles:0, saves:0, dribbles:0, failures:0, ownGoals:0 };
                  events.forEach(ev => {
                    if (ev?.playerId !== pid) return;
                    switch (ev.type) {
                      case 'goal': base.goals += 1; break;
                      case 'assist': base.assists += 1; break;
                      case 'tackle': base.tackles += 1; break;
                      case 'save': base.saves += 1; break;
                      case 'dribble': base.dribbles += 1; break;
                      case 'failure': base.failures += 1; break;
                      case 'ownGoal': base.ownGoals += 1; break;
                      default: break;
                    }
                  });
                  return base;
                };
                const statFor = (pid) => playerStats[pid] || deriveFromEvents(pid);
                return (
                  <div key={match.id || index} className="rounded-lg border border-gray-600 bg-gray-800/60 p-3 text-center">
                    <div className="flex items-center justify-between gap-2"><p className="text-sm uppercase tracking-wide text-gray-300">{tr("Partida")+" "}{index + 1}</p>{isAdmin && onEditMatch && <button type="button" onClick={() => onEditMatch(match)} className="rounded-lg border border-amber-500/50 px-3 py-1.5 text-xs font-bold text-amber-300">{tr("Editar estatísticas")}</button>}</div>
                    <p className="font-bold text-xl text-white">{tr("Time A")+" "}<span className="mx-2 text-2xl text-yellow-400">{scoreA}</span>
                      vs
                      <span className="mx-2 text-2xl text-yellow-400">{scoreB}</span>{" "+tr("Time B")}</p>
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                      <div>
                        <h5 className="text-xs uppercase tracking-[0.35em] text-gray-300 mb-1">{t('Time A')}</h5>
                        <ul className="space-y-1">
                          {(match?.teams?.teamA || []).map((p) => (
                            <li key={`A-${p?.id}`} className="text-[12px] text-gray-200">
                              <span className="font-semibold text-white mr-1">{p?.name}</span>
                              <span className="text-gray-300">{summarize(statFor(p?.id))}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h5 className="text-xs uppercase tracking-[0.35em] text-gray-300 mb-1">{t('Time B')}</h5>
                        <ul className="space-y-1">
                          {(match?.teams?.teamB || []).map((p) => (
                            <li key={`B-${p?.id}`} className="text-[12px] text-gray-200">
                              <span className="font-semibold text-white mr-1">{p?.name}</span>
                              <span className="text-gray-300">{summarize(statFor(p?.id))}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="mt-3 text-left">
                      <h4 className="text-xs uppercase tracking-[0.35em] text-gray-300">{t('Eventos')}</h4>
                      {events.length === 0 ? (
                        <div className="text-[11px] text-gray-300">{t('Nenhum evento registrado ainda.')}</div>
                      ) : (
                        <ul className="mt-2 space-y-1">
                          {events.map((ev) => (
                            <li key={ev.id} className="text-[12px] text-gray-200">
                              <span className="text-gray-400 mr-2">{`${Math.max(ev.minute||0,0)}'`}</span>
                              {teamLabel(ev.teamKey) && <span className="mr-2 text-gray-300">{teamLabel(ev.teamKey)}</span>}
                              <span>{describe(ev)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <div className="text-center flex items-center justify-center gap-3 flex-wrap">
        <button
          onClick={handlePrintSessionReport}
          className="rounded-lg bg-yellow-400 hover:bg-yellow-300 px-6 py-2 font-semibold text-black shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
        >{tr("Imprimir Relatório da Sessão")}</button>
        <button
          onClick={onBack}
          className="rounded-lg border border-gray-700 bg-gray-800 hover:border-yellow-400 hover:text-yellow-400 px-6 py-2 font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5 active:scale-95"
        >{tr("Voltar para o Historico de Sessoes")}</button>
      </div>

      <PostSessionVotingModal
        isOpen={isVotingOpen}
        onClose={() => setIsVotingOpen(false)}
        players={participants}
        voterId={currentUserUid}
        onSubmit={handleSubmitVoting}
      />
      </div>
    </div>
  );
};


export default SessionReportDetail;


