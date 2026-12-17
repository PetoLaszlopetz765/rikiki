import { useLayoutEffect, useState } from 'react';
import { createGame, parseSavedGame, ranking, schedule, score, validateRound } from './game';
import type { Game } from './game';
import './style.css';

const STORAGE_KEY = 'rikiki-game-v1';
const THEME_KEY = 'rikiki-theme';
type Theme = 'system' | 'light' | 'dark';

function isTheme(value: string): value is Theme {
  return value === 'system' || value === 'light' || value === 'dark';
}

function loadTheme(): { theme: Theme; error: string | null } {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === null) return { theme: 'system', error: null };
    if (isTheme(saved)) return { theme: saved, error: null };
    return { theme: 'system', error: 'A mentett megjelenési beállítás érvénytelen. Válassz új megjelenést.' };
  } catch {
    return { theme: 'system', error: 'A megjelenési beállítás nem olvasható a böngésző tárhelyéről.' };
  }
}

function loadGame(): { game: Game | null; error: string | null; blocked: boolean } {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return { game: saved ? parseSavedGame(saved) : null, error: null, blocked: false };
  } catch {
    return {
      game: null,
      error: 'A mentett játék nem olvasható vagy a böngésző tárhelye nem érhető el. A mentés megőrzése érdekében nem írjuk felül automatikusan.',
      blocked: true,
    };
  }
}

function App() {
  const [loaded] = useState(loadGame);
  const [loadedTheme] = useState(loadTheme);
  const [theme, setTheme] = useState<Theme>(loadedTheme.theme);
  const [themeError, setThemeError] = useState<string | null>(loadedTheme.error);
  const [game, setGame] = useState<Game | null>(loaded.game);
  const [storageError, setStorageError] = useState<string | null>(loaded.error);
  const [blocked, setBlocked] = useState(loaded.blocked);
  const [players, setPlayers] = useState(['', '', '']);
  const [ruleset, setRuleset] = useState<'excel' | 'custom'>('excel');
  const [maxCardsInput, setMaxCardsInput] = useState('13');
  const [peakRounds, setPeakRounds] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    function applyTheme() {
      document.documentElement.dataset.theme = theme === 'system'
        ? (preference.matches ? 'dark' : 'light')
        : theme;
    }
    applyTheme();
    preference.addEventListener('change', applyTheme);
    return () => preference.removeEventListener('change', applyTheme);
  }, [theme]);

  function changeTheme(value: string) {
    if (!isTheme(value)) {
      setThemeError('Érvénytelen megjelenési beállítás.');
      return;
    }
    setTheme(value);
    try {
      localStorage.setItem(THEME_KEY, value);
      setThemeError(null);
    } catch {
      setThemeError('A megjelenési beállítást nem sikerült menteni; frissítés után elveszhet.');
    }
  }

  function saveGame(next: Game) {
    setGame(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setStorageError(null);
    } catch {
      setStorageError('A játékot nem sikerült menteni a böngészőben. Frissítéskor az adatok elveszhetnek.');
    }
  }

  function clearSavedGame() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setStorageError(null);
      setBlocked(false);
      setGame(null);
      setError(null);
    } catch {
      setStorageError('A mentést nem sikerült törölni: a böngésző tárhelye nem érhető el.');
    }
  }

  function startGame(event: React.FormEvent) {
    event.preventDefault();
    const names = players.map((name) => name.trim());
    if (names.some((name) => !name)) {
      setError('Minden játékosnak adj nevet, vagy távolítsd el az üres mezőt.');
      return;
    }
    if (new Set(names.map((name) => name.toLocaleLowerCase('hu'))).size !== names.length) {
      setError('A játékosok könnyebb megkülönböztetéséhez adj különböző neveket.');
      return;
    }
    const maxCards = ruleset === 'excel' ? 13 : Number(maxCardsInput);
    if ((ruleset === 'custom' && !/^\d+$/.test(maxCardsInput)) ||
        !Number.isInteger(maxCards) || maxCards < 1 || maxCards > 52) {
      setError('A maximális lapszám 1 és 52 közötti egész szám legyen.');
      return;
    }
    saveGame(createGame(names, maxCards, peakRounds));
    setError(null);
  }

  function updateDraft(kind: 'bids' | 'tricks', index: number, value: string) {
    if (!game || game.reviewing) return;
    const entries = [...game[kind]];
    entries[index] = value;
    saveGame({ ...game, [kind]: entries });
    setError(null);
  }

  function calculate(event: React.FormEvent) {
    event.preventDefault();
    if (!game || game.reviewing) return;
    const cards = schedule(game.maxCards, game.peakRounds)[game.rounds.length];
    const problem = validateRound(game.bids, game.tricks, cards);
    if (problem) {
      setError(problem);
      return;
    }
    const bids = game.bids.map(Number);
    const tricks = game.tricks.map(Number);
    saveGame({ ...game, bids: bids.map(String), tricks: tricks.map(String),
      rounds: [...game.rounds, { bids, tricks }], reviewing: true });
    setError(null);
  }

  function editLastRound() {
    if (!game || !game.reviewing) return;
    saveGame({ ...game, rounds: game.rounds.slice(0, -1), reviewing: false });
    setError(null);
  }

  function nextRound() {
    if (!game || !game.reviewing) return;
    saveGame({ ...game, bids: game.players.map(() => ''), tricks: game.players.map(() => ''), reviewing: false });
  }

  function exportCsv() {
    if (!game) return;
    const cell = (value: string | number) => {
      let text = String(value);
      if (/^[\s]*[=+\-@\t\r]/.test(text) && typeof value === 'string') text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const rows: (string | number)[][] = [['Osztás', 'Lapok', 'Játékos', 'Vállalás', 'Ütés', 'Pont']];
    const cards = schedule(game.maxCards, game.peakRounds);
    game.rounds.forEach((round, roundIndex) => game.players.forEach((name, i) => {
      rows.push([roundIndex + 1, cards[roundIndex], name, round.bids[i], round.tricks[i], score(round.bids[i], round.tricks[i])]);
    }));
    const file = new Blob(['\uFEFF', rows.map((row) => row.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rikiki-eredmeny.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const cards = game ? schedule(game.maxCards, game.peakRounds) : [];
  const setupMaxCards = ruleset === 'excel' ? 13 : Number(maxCardsInput);
  const validSetupMax = (ruleset === 'excel' || /^\d+$/.test(maxCardsInput)) &&
    Number.isInteger(setupMaxCards) && setupMaxCards >= 1 && setupMaxCards <= 52;
  const roundIndex = game ? game.rounds.length - (game.reviewing ? 1 : 0) : 0;
  const finished = Boolean(game && game.reviewing && game.rounds.length === cards.length);
  const leaders = game ? ranking(game.players, game.rounds) : [];
  const currentRound = game?.reviewing ? game.rounds[game.rounds.length - 1] : null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="./" aria-label="Rikiki kezdőlap"><span className="brand-icon">♠</span><span>ri<span className="brand-accent">ki</span>ki<span className="brand-dot">.</span></span></a>
        <span className="top-note"><span className="status-dot" /> A PARTI PONTOZÓJA</span>
        <div className="theme-switch">
          <label htmlFor="theme">Megjelenés</label>
          <select id="theme" value={theme} onChange={(event) => changeTheme(event.target.value)}>
            <option value="system">Automatikus</option>
            <option value="light">Világos</option>
            <option value="dark">Sötét</option>
          </select>
        </div>
      </header>
      <main>
        <section className="intro">
          <div className="intro-copy">
            <div className="eyebrow"><span>♣</span> EGY ASZTAL, SOK TÖRTÉNET</div>
            <h1>A lapok nálatok.<br /><em>A pontok nálunk.</em></h1>
            <p>A rikiki izgalmát hoztátok, a számolást bízzátok ránk. Indulhat a következő nagy parti?</p>
          </div>
          <div className="card-art" aria-hidden="true"><div className="playing-card back-card"><span>♣</span></div><div className="playing-card front-card"><small>A</small><span>♥</span><small>A</small></div><div className="art-sparkle">✳</div></div>
        </section>

        {themeError && <div className="notice warning" role="alert">{themeError}</div>}
        {storageError && <div className="notice warning" role="alert">{storageError}{blocked && <button className="text-button" type="button" onClick={() => { if (window.confirm('Biztosan törlöd a nem olvasható mentést?')) clearSavedGame(); }}>Mentés törlése</button>}</div>}

        {blocked ? null : !game ? (
          <div className="content-grid setup-grid">
            <section className="panel setup-panel">
              <div className="section-heading"><div><div className="overline">KEZDJÜNK BELE</div><h2>Új parti</h2><p>Először gyűjtsük össze a társaságot.</p></div><span className="heading-icon">✳</span></div>
              <form onSubmit={startGame}>
                <div className="label-row"><label>JÁTÉKOSOK</label><span>{players.length} JÁTÉKOS</span></div>
                <div className="player-list">
                  {players.map((name, index) => <div className="player-input" key={index}><span className="player-number">{String(index + 1).padStart(2, '0')}</span><input aria-label={`${index + 1}. játékos neve`} maxLength={40} placeholder={`${index + 1}. játékos neve`} value={name} onChange={(event) => { const updated = [...players]; updated[index] = event.target.value; setPlayers(updated); setError(null); }} />{players.length > 1 && <button className="remove-player" type="button" aria-label={`${index + 1}. játékos eltávolítása`} onClick={() => setPlayers(players.filter((_, i) => i !== index))}>×</button>}</div>)}
                </div>
                <button className="add-player" type="button" onClick={() => setPlayers([...players, ''])}><span>＋</span> Játékos hozzáadása</button>
                <div className="setup-divider" />
                <div className="setting-row"><div><label htmlFor="ruleset">SZABÁLYVÁLTOZAT</label><p>Mindkét változat az Excel pontozását követi.</p></div><select id="ruleset" value={ruleset} onChange={(event) => { setRuleset(event.target.value === 'custom' ? 'custom' : 'excel'); setError(null); }}><option value="excel">Eredeti Excel</option><option value="custom">Egyéni lapszám</option></select></div>
                {ruleset === 'custom' && <div className="setting-row setting-spaced"><div><label htmlFor="maxCards">MAXIMÁLIS LAPSZÁM</label><p>Az osztások 1-től idáig, majd visszafelé haladnak.</p></div><input className="setting-input" id="maxCards" type="text" inputMode="numeric" value={maxCardsInput} onChange={(event) => { setMaxCardsInput(event.target.value); setError(null); }} /></div>}
                <div className="setting-row setting-spaced"><div><label htmlFor="peakRounds">LEGNAGYOBB OSZTÁS</label><p>Ennyiszer játsszatok a maximális lapszámmal.</p></div><select id="peakRounds" value={peakRounds} onChange={(event) => setPeakRounds(Number(event.target.value))}>{[1, 2, 3, 4].map((n) => <option value={n} key={n}>{n} alkalom</option>)}</select></div>
                {validSetupMax && players.length * setupMaxCards > 52 && <p className="small-warning">{setupMaxCards} lap kiosztásához {players.length} játékosnál {players.length * setupMaxCards} lap szükséges, ami több egy 52 lapos paklinál. Egyeztessetek a pakliról.</p>}
                {error && <div className="notice error" role="alert">{error}</div>}
                <button className="primary-button wide" type="submit">Indulhat a játék <span>→</span></button>
              </form>
            </section>
            <aside className="sidebar">
              <div className="tip-card"><div className="tip-suit">♦</div><div className="overline">JÓ TUDNI</div><h3>Kevesebb számolás,<br />több játék.</h3><p>A parti ezen az eszközön, a böngészőben mentődik. Nem kell hozzá fiók vagy adatbázis.</p><div className="tip-line" /><small>01 <span> / </span> KÉSZÜLJETEK A PARTIRA</small></div>
              <Rules />
            </aside>
          </div>
        ) : (
          <div className="content-grid game-grid">
            <section className="panel round-panel">
              <div className="round-top"><div><div className="overline">{finished ? 'A PARTI VÉGET ÉRT' : 'MOST AZ ASZTALON'}</div><h2>{finished ? 'Szép játék volt!' : `${cards[roundIndex]} lapos osztás`}</h2><p>{finished ? 'Itt a végeredmény. Ideje visszavágót kérni?' : `${roundIndex + 1}. osztás / ${cards.length}`}</p></div><div className="round-badge"><span>♠</span><strong>{cards[roundIndex]}</strong><small>LAP</small></div></div>
              <div className="progress-track" aria-label={`${game.rounds.length} kész osztás a ${cards.length}-ból`}><span style={{ width: `${game.rounds.length / cards.length * 100}%` }} /></div>
              <div className="first-player"><span>✦</span> {finished ? 'Az utolsó osztásban kezdett:' : 'Ebben az osztásban kezd:'} <strong>{game.players[roundIndex % game.players.length]}</strong></div>
              <form onSubmit={calculate}>
                <div className="score-head"><span>JÁTÉKOS</span><span>VÁLLALÁS</span><span>ÜTÉS</span><span>PONT</span></div>
                <div className="score-list">
                  {game.players.map((name, index) => <div className="score-row" key={index}>
                    <div className="score-player"><span className="avatar">{name.charAt(0).toLocaleUpperCase('hu')}</span><strong>{name}</strong></div>
                    <input type="text" inputMode="numeric" pattern="[0-9]*" aria-label={`${name} vállalása`} value={game.bids[index]} disabled={game.reviewing} placeholder="–" onChange={(event) => updateDraft('bids', index, event.target.value)} />
                    <input type="text" inputMode="numeric" pattern="[0-9]*" aria-label={`${name} ütései`} value={game.tricks[index]} disabled={game.reviewing} placeholder="–" onChange={(event) => updateDraft('tricks', index, event.target.value)} />
                    <span className={`round-points ${currentRound && score(currentRound.bids[index], currentRound.tricks[index]) < 0 ? 'negative' : ''}`}>{currentRound ? `${score(currentRound.bids[index], currentRound.tricks[index]) > 0 ? '+' : ''}${score(currentRound.bids[index], currentRound.tricks[index])}` : '—'}</span>
                  </div>)}
                </div>
                {error && <div className="notice error" role="alert">{error}</div>}
                {!game.reviewing ? <button className="primary-button wide" type="submit">Pontok kiszámolása <span>→</span></button> : <div className="round-actions"><button className="secondary-button" type="button" onClick={editLastRound}>← Osztás javítása</button>{!finished && <button className="primary-button" type="button" onClick={nextRound}>Következő osztás <span>→</span></button>}</div>}
              </form>
              <div className="round-footer"><span>♧</span> Az ütések összege mindig az osztott lapok száma.</div>
            </section>
            <aside className="sidebar">
              <section className="panel leaderboard">
                <div className="leader-heading"><div><div className="overline">A PARTI ÁLLÁSA</div><h2>{finished ? 'Végeredmény' : 'Ranglista'}</h2></div><span className="live-tag"><span /> {finished ? 'VÉGE' : 'ÉLŐ'}</span></div>
                <p className="leader-subtitle">{game.rounds.length === 0 ? 'Mindenki tiszta lappal indul.' : `${game.rounds.length} lezárt osztás után`}</p>
                <div className="ranking-list">{leaders.map((player) => <div className="ranking-row" key={player.index}><span className={`place ${player.place === 1 ? 'first-place' : ''}`}>{String(player.place).padStart(2, '0')}</span><span className="rank-avatar">{player.name.charAt(0).toLocaleUpperCase('hu')}</span><strong>{player.name}</strong><span className="rank-score">{player.total}<small>pont</small></span></div>)}</div>
                <div className="leader-foot">✦ &nbsp; Holtversenyben azonos helyezés jár.</div>
              </section>
              {game.rounds.length > 0 && <details className="panel history"><summary>Korábbi osztások <span>＋</span></summary><div className="history-content">{game.rounds.map((round, index) => <div className="history-round" key={index}><strong>{index + 1}. osztás · {cards[index]} lap</strong>{game.players.map((name, playerIndex) => <p key={playerIndex}><span>{name}: {round.bids[playerIndex]} / {round.tricks[playerIndex]}</span><b>{score(round.bids[playerIndex], round.tricks[playerIndex])} pont</b></p>)}</div>)}</div><button type="button" className="text-button" onClick={exportCsv}>Eredmények letöltése (CSV) ↓</button></details>}
              <Rules />
              <button className="new-game" type="button" onClick={() => { if (window.confirm('Új partit kezdesz? Az ezen az eszközön mentett jelenlegi játék törlődik.')) clearSavedGame(); }}>↺ &nbsp; Új parti kezdése</button>
            </aside>
          </div>
        )}
      </main>
      <footer><span><b>rikiki<span>.</span></b> &nbsp; A jó partikhoz.</span><span>EGY PAKLI. EGY TÁRSASÁG. SOK NEVETÉS.</span></footer>
    </div>
  );
}

function Rules() {
  return <details className="rules-card"><summary><span className="rules-icon">?</span><span><strong>Hogy is van ez?</strong><small>A szabályok röviden</small></span><b>＋</b></summary><div className="rules-content"><p>Vállaljatok ütésszámot, majd játsszátok le az osztást. A cél a vállalás pontos teljesítése.</p><p>Az egyik változatban a hívott színt kell követni, ha van belőle lapod, de felülütni nem kötelező. A következő ütést az előző nyertese kezdi.</p><p><strong>Pontosan:</strong> 10 pont + ütésenként 2 pont. <strong>Eltérésnél:</strong> eltérésenként −2 pont.</p><p>Az osztások 1 laptól a választott maximumig nőnek, majd visszacsökkennek. Az adu és a pontozás társaságonként eltérhet; ez a pontozó az eredeti Excel pontozását használja.</p><a href="https://www.kartya-jatek.hu/rikiki/" target="_blank" rel="noreferrer">Egy lehetséges szabályváltozat ↗</a></div></details>;
}

export default App;
