import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { createGame, parseSavedGame, ranking, schedule, score, validEntries, validateRound } from './game';
import type { Game } from './game';
import { detectLanguage, isLanguage, languages, translate } from './i18n';
import type { Language, MessageKey } from './i18n';
import './style.css';

const STORAGE_KEY = 'rikiki-game-v1';
const THEME_KEY = 'rikiki-theme';
const LANGUAGE_KEY = 'rikiki-language';
type Theme = 'system' | 'light' | 'dark';
type LanguageChoice = Language | 'system';
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

const mobilePrivacyLabels: Record<Language, string> = {
  hu: 'Mobilalkalmazás adatvédelmi tájékoztatója',
  en: 'Mobile app privacy policy',
  zh: '移动应用隐私政策',
  hi: 'मोबाइल ऐप की गोपनीयता नीति',
  es: 'Privacidad de la aplicación móvil',
  fr: 'Confidentialité de l’application mobile',
  ar: 'خصوصية تطبيق الجوال',
  bn: 'মোবাইল অ্যাপের গোপনীয়তা নীতি',
  pt: 'Privacidade do aplicativo móvel',
  ru: 'Конфиденциальность мобильного приложения',
  id: 'Privasi aplikasi seluler',
  de: 'Datenschutz der Mobilapp',
};

function isTheme(value: string): value is Theme {
  return value === 'system' || value === 'light' || value === 'dark';
}

function loadTheme(): { theme: Theme; error: MessageKey | null } {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === null) return { theme: 'system', error: null };
    if (isTheme(saved)) return { theme: saved, error: null };
    return { theme: 'system', error: 'badTheme' };
  } catch {
    return { theme: 'system', error: 'themeRead' };
  }
}

function loadLanguage(): { choice: LanguageChoice; error: MessageKey | null } {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === null || saved === 'system') return { choice: 'system', error: null };
    if (isLanguage(saved)) return { choice: saved, error: null };
    return { choice: 'system', error: 'languageRead' };
  } catch {
    return { choice: 'system', error: 'languageRead' };
  }
}

function loadGame(): { game: Game | null; error: MessageKey | null; blocked: boolean } {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return { game: saved ? parseSavedGame(saved) : null, error: null, blocked: false };
  } catch {
    return {
      game: null,
      error: 'gameRead',
      blocked: true,
    };
  }
}

function App() {
  const [loaded] = useState(loadGame);
  const [loadedTheme] = useState(loadTheme);
  const [loadedLanguage] = useState(loadLanguage);
  const [languageChoice, setLanguageChoice] = useState<LanguageChoice>(loadedLanguage.choice);
  const [languageError, setLanguageError] = useState<MessageKey | null>(loadedLanguage.error);
  const [deviceLanguages, setDeviceLanguages] = useState(() => navigator.languages);
  const language = languageChoice === 'system' ? detectLanguage(deviceLanguages) : languageChoice;
  const t = (key: MessageKey, values?: Record<string, string | number>) => translate(language, key, values);
  const [theme, setTheme] = useState<Theme>(loadedTheme.theme);
  const [themeError, setThemeError] = useState<MessageKey | null>(loadedTheme.error);
  const [game, setGame] = useState<Game | null>(loaded.game);
  const [storageError, setStorageError] = useState<MessageKey | null>(loaded.error);
  const [blocked, setBlocked] = useState(loaded.blocked);
  const [players, setPlayers] = useState(['', '', '']);
  const [ruleset, setRuleset] = useState<'excel' | 'custom'>('excel');
  const [maxCardsInput, setMaxCardsInput] = useState('13');
  const [peakRounds, setPeakRounds] = useState(1);
  const [error, setError] = useState<MessageKey | null>(null);
  const [swError, setSwError] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installError, setInstallError] = useState(false);
  const celebrationRef = useRef<HTMLElement>(null);
  const shouldShowCelebration = useRef(false);
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisterError: () => setSwError(true) });

  useEffect(() => {
    const update = () => setDeviceLanguages(navigator.languages);
    window.addEventListener('languagechange', update);
    return () => window.removeEventListener('languagechange', update);
  }, []);

  useEffect(() => {
    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.title = 'Rikiki';
  }, [language]);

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
      setThemeError('badTheme');
      return;
    }
    setTheme(value);
    try {
      localStorage.setItem(THEME_KEY, value);
      setThemeError(null);
    } catch {
      setThemeError('themeWrite');
    }
  }

  function changeLanguage(value: string) {
    if (value !== 'system' && !isLanguage(value)) {
      setLanguageError('languageRead');
      return;
    }
    setLanguageChoice(value);
    try {
      localStorage.setItem(LANGUAGE_KEY, value);
      setLanguageError(null);
    } catch {
      setLanguageError('languageWrite');
    }
  }

  function saveGame(next: Game) {
    setGame(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setStorageError(null);
    } catch {
      setStorageError('gameWrite');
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
      setStorageError('gameDelete');
    }
  }

  function newGame() {
    if (!game || !window.confirm(t('confirmNew'))) return;
    setPlayers([...game.players]);
    setRuleset(game.ruleset);
    setMaxCardsInput(String(game.maxCards));
    setPeakRounds(game.peakRounds);
    clearSavedGame();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  async function installApp() {
    if (!installPrompt) return;
    setInstallPrompt(null);
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallError(false);
    } catch {
      setInstallError(true);
    }
  }

  function startGame(event: React.FormEvent) {
    event.preventDefault();
    const names = players.map((name) => name.trim());
    if (names.some((name) => !name)) {
      setError('errNames');
      return;
    }
    if (new Set(names.map((name) => name.toLocaleLowerCase('hu'))).size !== names.length) {
      setError('errDuplicate');
      return;
    }
    const maxCards = ruleset === 'excel' ? 13 : Number(maxCardsInput);
    if ((ruleset === 'custom' && !/^\d+$/.test(maxCardsInput)) ||
        !Number.isInteger(maxCards) || maxCards < 1 || maxCards > 52) {
      setError('errMax');
      return;
    }
    saveGame(createGame(names, maxCards, peakRounds, ruleset));
    setError(null);
  }

  function updateDraft(kind: 'bids' | 'tricks', index: number, value: string) {
    if (!game || game.reviewing || (kind === 'bids' && game.phase !== 'bids') || (kind === 'tricks' && game.phase !== 'tricks')) return;
    const entries = [...game[kind]];
    entries[index] = value;
    saveGame({ ...game, [kind]: entries });
    setError(null);
  }

  function calculate(event: React.FormEvent) {
    event.preventDefault();
    if (!game || game.reviewing) return;
    const roundSchedule = schedule(game.maxCards, game.peakRounds);
    const cards = roundSchedule[game.rounds.length];
    if (game.phase === 'bids') {
      if (!validEntries(game.bids, cards)) {
        setError('errBids');
        return;
      }
      saveGame({ ...game, phase: 'tricks' });
      setError(null);
      return;
    }
    const problem = validateRound(game.bids, game.tricks, cards);
    if (problem) {
      setError(problem);
      return;
    }
    const bids = game.bids.map(Number);
    const tricks = game.tricks.map(Number);
    shouldShowCelebration.current = game.rounds.length + 1 === roundSchedule.length;
    saveGame({ ...game, bids: bids.map(String), tricks: tricks.map(String),
      rounds: [...game.rounds, { bids, tricks }], reviewing: true });
    setError(null);
  }

  function editLastRound() {
    if (!game || !game.reviewing) return;
    saveGame({ ...game, rounds: game.rounds.slice(0, -1), reviewing: false, phase: 'tricks' });
    setError(null);
  }

  function nextRound() {
    if (!game || !game.reviewing) return;
    saveGame({ ...game, bids: game.players.map(() => ''), tricks: game.players.map(() => ''), reviewing: false, phase: 'bids' });
  }

  function exportCsv() {
    if (!game) return;
    const cell = (value: string | number) => {
      let text = String(value);
      if (/^[\s]*[=+\-@\t\r]/.test(text) && typeof value === 'string') text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const rows: (string | number)[][] = [['#', t('cards'), t('player'), t('bid'), t('tricks'), t('points')]];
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
  const winners = finished ? leaders.filter((player) => player.place === 1) : [];
  const currentRound = game?.reviewing ? game.rounds[game.rounds.length - 1] : null;

  useLayoutEffect(() => {
    if (finished && shouldShowCelebration.current) {
      celebrationRef.current?.scrollIntoView({ block: 'center' });
      shouldShowCelebration.current = false;
    }
  }, [finished]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="./" aria-label={t('brandLabel')}><span className="brand-icon">♠</span><span>ri<span className="brand-accent">ki</span>ki<span className="brand-dot">.</span></span></a>
        <span className="top-note"><span className="status-dot" /> {t('tagline')}</span>
        <div className="preferences">
          <div className="theme-switch">
            <label htmlFor="language">{t('language')}</label>
            <select id="language" value={languageChoice} onChange={(event) => changeLanguage(event.target.value)}>
              <option value="system">{t('themeSystem')}</option>
              {Object.entries(languages).map(([code, name]) => <option value={code} key={code}>{name}</option>)}
            </select>
          </div>
          <div className="theme-switch">
            <label htmlFor="theme">{t('theme')}</label>
            <select id="theme" value={theme} onChange={(event) => changeTheme(event.target.value)}>
              <option value="system">{t('themeSystem')}</option>
              <option value="light">{t('themeLight')}</option>
              <option value="dark">{t('themeDark')}</option>
            </select>
          </div>
        </div>
      </header>
      <main>
        <section className="intro">
          <div className="intro-copy">
            <div className="eyebrow"><span>♣</span> {t('eyebrow')}</div>
            <h1>{t('hero1')}<br /><em>{t('hero2')}</em></h1>
            <p>{t('heroText')}</p>
          </div>
          <div className="card-art" aria-hidden="true"><div className="playing-card back-card"><span>♣</span></div><div className="playing-card front-card"><small>A</small><span>♥</span><small>A</small></div><div className="art-sparkle">✳</div></div>
        </section>

        <details className="install-card">
          <summary>↓ &nbsp; {t('installTitle')}</summary>
          <div className="install-content">
            <p>{t('installIntro')}</p>
            <p>{t('installAndroid')}</p>
            <p>{t('installIos')}</p>
            <p>{t('installDesktop')}</p>
            {installPrompt && <button className="primary-button" type="button" onClick={() => { void installApp(); }}>{t('installAction')}</button>}
            {installError && <p className="notice warning" role="alert">{t('installError')}</p>}
          </div>
        </details>

        {themeError && <div className="notice warning" role="alert">{t(themeError)}</div>}
        {languageError && <div className="notice warning" role="alert">{t(languageError)}</div>}
        {storageError && <div className="notice warning" role="alert">{t(storageError)}{blocked && <button className="text-button" type="button" onClick={() => { if (window.confirm(t('confirmDelete'))) clearSavedGame(); }}>{t('deleteSave')}</button>}</div>}
        {swError && <div className="notice warning" role="alert">{t('swError')}</div>}
        {(offlineReady || needRefresh) && <div className="notice pwa-notice" role="status">
          <span>{t(needRefresh ? 'updateReady' : 'offlineReady')}</span>
          {needRefresh && <button className="text-button" type="button" disabled={Boolean(storageError)} onClick={() => { void updateServiceWorker(true).catch(() => setSwError(true)); }}>{t('updateAction')}</button>}
          <button className="text-button" type="button" onClick={() => { setOfflineReady(false); setNeedRefresh(false); }}>{t('dismiss')}</button>
        </div>}

        {blocked ? null : !game ? (
          <div className="content-grid setup-grid">
            <section className="panel setup-panel">
              <div className="section-heading"><div><div className="overline">{t('setupTag')}</div><h2>{t('setupTitle')}</h2><p>{t('setupHint')}</p></div><span className="heading-icon">✳</span></div>
              <form onSubmit={startGame}>
                <div className="label-row"><span>{t('players')}</span><span>{t('playerCount', { count: players.length })}</span></div>
                <div className="player-list">
                  {players.map((name, index) => <div className="player-input" key={index}><span className="player-number">{String(index + 1).padStart(2, '0')}</span><input dir="auto" aria-label={t('playerName', { count: index + 1 })} maxLength={40} placeholder={t('playerName', { count: index + 1 })} value={name} onChange={(event) => { const updated = [...players]; updated[index] = event.target.value; setPlayers(updated); setError(null); }} />{players.length > 1 && <button className="remove-player" type="button" aria-label={t('removePlayer', { count: index + 1 })} onClick={() => setPlayers(players.filter((_, i) => i !== index))}>×</button>}</div>)}
                </div>
                <button className="add-player" type="button" onClick={() => setPlayers([...players, ''])}><span>＋</span> {t('addPlayer')}</button>
                <div className="setup-divider" />
                <div className="setting-row"><div><label htmlFor="ruleset">{t('ruleset')}</label><p>{t('rulesetHint')}</p></div><select id="ruleset" value={ruleset} onChange={(event) => { setRuleset(event.target.value === 'custom' ? 'custom' : 'excel'); setError(null); }}><option value="excel">{t('excel')}</option><option value="custom">{t('custom')}</option></select></div>
                {ruleset === 'custom' && <div className="setting-row setting-spaced"><div><label htmlFor="maxCards">{t('maxCards')}</label><p>{t('maxHint')}</p></div><input className="setting-input" id="maxCards" type="text" inputMode="numeric" value={maxCardsInput} onChange={(event) => { setMaxCardsInput(event.target.value); setError(null); }} /></div>}
                <div className="setting-row setting-spaced"><div><label htmlFor="peakRounds">{t('peak')}</label><p>{t('peakHint')}</p></div><select id="peakRounds" value={peakRounds} onChange={(event) => setPeakRounds(Number(event.target.value))}>{[1, 2, 3, 4].map((n) => <option value={n} key={n}>{t('times', { count: n })}</option>)}</select></div>
                {validSetupMax && players.length * setupMaxCards > 52 && <p className="small-warning">{t('deckWarning', { cards: setupMaxCards, players: players.length, total: players.length * setupMaxCards })}</p>}
                {error && <div className="notice error" role="alert">{t(error, { cards: setupMaxCards })}</div>}
                <button className="primary-button wide" type="submit">{t('start')} <span>→</span></button>
              </form>
            </section>
            <aside className="sidebar">
              <div className="tip-card"><div className="tip-suit">♦</div><div className="overline">{t('tipTag')}</div><h3>{t('tipTitle')}</h3><p>{t('tipText')}</p><div className="tip-line" /><small>01 <span> / </span> {t('tipFoot')}</small></div>
              <Rules language={language} />
            </aside>
          </div>
        ) : (
          <div className="content-grid game-grid">
            <section className="panel round-panel">
              {finished && <section ref={celebrationRef} className="celebration" aria-labelledby="winner-heading">
                <div className="confetti" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div>
                <div className="trophy" aria-hidden="true">
                  <svg viewBox="0 0 64 64" fill="none">
                    <path d="M20 9h24v13c0 11-5 17-12 17s-12-6-12-17V9Z" fill="currentColor" />
                    <path d="M20 14H11v5c0 8 4 12 12 12M44 14h9v5c0 8-4 12-12 12M32 39v9m-9 7h18m-15-7h12" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="m32 16 1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5L32 16Z" fill="#FFF6D8" />
                  </svg>
                </div>
                <p className="celebration-label">{t('celebrationLabel')}</p>
                <h3 id="winner-heading">{t(winners.length === 1 ? 'winner' : 'winners')}</h3>
                <ul className="winner-names">{winners.map((winner) => <li key={winner.index}><bdi>{winner.name}</bdi></li>)}</ul>
                <p className="winner-points">{winners[0].total} {t('points')} · {t(winners.length === 1 ? 'congrats' : 'tied')}</p>
              </section>}
              <div className="round-top"><div><div className="overline">{t(finished ? 'finished' : 'now')}</div><h2>{finished ? t('finishTitle') : t('dealTitle', { count: cards[roundIndex] })}</h2><p>{finished ? t('finishHint') : t('roundProgress', { round: roundIndex + 1, total: cards.length })}</p></div><div className="round-badge"><span>♠</span><strong>{cards[roundIndex]}</strong><small>{t('cards')}</small></div></div>
              <div className="progress-track" aria-label={t('progressLabel', { count: game.rounds.length, total: cards.length })}><span style={{ width: `${game.rounds.length / cards.length * 100}%` }} /></div>
              <div className="first-player"><span>✦</span> {t(finished ? 'firstLast' : 'firstCurrent')} <strong><bdi>{game.players[roundIndex % game.players.length]}</bdi></strong></div>
              <form onSubmit={calculate}>
                {!game.reviewing && <p className="entry-stage" aria-live="polite">{t(game.phase === 'bids' ? 'bidStage' : 'trickStage')}</p>}
                <div className="score-head"><span>{t('player')}</span><span>{t('bid')}</span><span>{t('tricks')}</span><span>{t('points')}</span></div>
                <div className="score-list">
                  {game.players.map((name, index) => <div className="score-row" key={index}>
                    <div className="score-player"><span className="avatar">{Array.from(name)[0].toLocaleUpperCase(language)}</span><strong><bdi>{name}</bdi></strong></div>
                    <input type="text" inputMode="numeric" pattern="[0-9]*" aria-label={`${name}: ${t('bid')}`} value={game.bids[index]} disabled={game.reviewing || game.phase !== 'bids'} placeholder="–" onChange={(event) => updateDraft('bids', index, event.target.value)} />
                    <input type="text" inputMode="numeric" pattern="[0-9]*" aria-label={`${name}: ${t('tricks')}`} value={game.tricks[index]} disabled={game.reviewing || game.phase !== 'tricks'} placeholder="–" onChange={(event) => updateDraft('tricks', index, event.target.value)} />
                    <span className={`round-points ${currentRound && score(currentRound.bids[index], currentRound.tricks[index]) < 0 ? 'negative' : ''}`}>{currentRound ? `${score(currentRound.bids[index], currentRound.tricks[index]) > 0 ? '+' : ''}${score(currentRound.bids[index], currentRound.tricks[index])}` : '—'}</span>
                  </div>)}
                </div>
                {error && <div className="notice error" role="alert">{t(error, { cards: cards[roundIndex] })}</div>}
                {!game.reviewing ? <div className="round-actions">
                  {game.phase === 'tricks' && <button className="secondary-button" type="button" onClick={() => { saveGame({ ...game, phase: 'bids' }); setError(null); }}>← {t('editBids')}</button>}
                  <button className="primary-button" type="submit">{t(game.phase === 'bids' ? 'confirmBids' : 'calculate')} <span>→</span></button>
                </div> : <div className="round-actions"><button className="secondary-button" type="button" onClick={editLastRound}>← {t('edit')}</button>{!finished && <button className="primary-button" type="button" onClick={nextRound}>{t('next')} <span>→</span></button>}</div>}
              </form>
              <div className="round-footer"><span>♧</span> {t('roundFooter')}</div>
              <button className="secondary-button new-game" type="button" onClick={newGame}>↺ &nbsp; {t('newGameButton')}</button>
            </section>
            <aside className="sidebar">
              <section className="panel leaderboard">
                <div className="leader-heading"><div><div className="overline">{t('status')}</div><h2>{t('ranking')}</h2></div><span className="live-tag"><span /> {t(finished ? 'end' : 'live')}</span></div>
                <p className="leader-subtitle">{game.rounds.length === 0 ? t('noRounds') : t('roundsDone', { count: game.rounds.length })}</p>
                <div className="ranking-list">{leaders.map((player) => <div className={`ranking-row${finished && player.place === 1 ? ' winner-row' : ''}`} key={player.index}><span className={`place ${player.place === 1 ? 'first-place' : ''}`}>{String(player.place).padStart(2, '0')}</span><span className="rank-avatar">{Array.from(player.name)[0].toLocaleUpperCase(language)}</span><strong><bdi>{player.name}</bdi></strong><span className="rank-score">{player.total}<small>{t('points')}</small></span></div>)}</div>
                <div className="leader-foot">✦ &nbsp; {t('tieHint')}</div>
              </section>
              {game.rounds.length > 0 && <details className="panel history"><summary>{t('history')} <span>＋</span></summary><div className="history-content">{game.rounds.map((round, index) => <div className="history-round" key={index}><strong>{t('historyRow', { round: index + 1, cards: cards[index] })}</strong>{game.players.map((name, playerIndex) => <p key={playerIndex}><span><bdi>{name}</bdi>: {round.bids[playerIndex]} / {round.tricks[playerIndex]}</span><b>{score(round.bids[playerIndex], round.tricks[playerIndex])} {t('points')}</b></p>)}</div>)}</div><button type="button" className="text-button" onClick={exportCsv}>{t('download')} ↓</button></details>}
              <Rules language={language} />
            </aside>
          </div>
        )}
      </main>
      <footer><span><b>rikiki<span>.</span></b> &nbsp; {t('footerLine')}</span><span>{t('footerTag')}</span><a href={`${import.meta.env.BASE_URL}privacy-policy.html#${language}`}>{mobilePrivacyLabels[language]}</a></footer>
    </div>
  );
}

function Rules({ language }: { language: Language }) {
  const t = (key: MessageKey) => translate(language, key);
  const paragraphs: MessageKey[] = ['ruleGoal', 'ruleDeal', 'ruleBid', 'rulePlay', 'ruleTrump', 'ruleScore', 'ruleExample', 'ruleVariants'];
  return <details className="rules-card"><summary><span className="rules-icon">?</span><span><strong>{t('rulesTitle')}</strong><small>{t('rulesSubtitle')}</small></span><b>＋</b></summary><div className="rules-content">{paragraphs.map((key) => <p key={key}>{t(key)}</p>)}<a href="https://www.kartya-jatek.hu/rikiki/" target="_blank" rel="noreferrer">{t('ruleSource')} ↗</a></div></details>;
}

export default App;
