import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, BriefcaseBusiness, Check, ChevronLeft, ChevronRight, Keyboard, Lightbulb, LogOut, Plane, Search, ShoppingBag, TrendingUp, Trophy, Volume2 } from 'lucide-react';
import { chapters, sentences, type Chapter, type LevelId, type SceneId } from './content';
import { checkWords, localDay, wordsOf } from './practice';
import { completeSentence, completedIds, firstUnanswered, isChapterCleared, loadCourseProgress } from './course-progress';
import { mechanicalSounds, playKeySound, playSuccessSound, prepareAudio, type MechanicalSound } from './audio';

const scenes = [
  { id: 'travel' as SceneId, label: '旅游', icon: Plane },
  { id: 'work' as SceneId, label: '工作', icon: BriefcaseBusiness },
  { id: 'life' as SceneId, label: '生活', icon: ShoppingBag },
];
const levels = [
  { id: 'beginner' as LevelId, label: '初级' },
  { id: 'intermediate' as LevelId, label: '中级' },
  { id: 'advanced' as LevelId, label: '高级' },
];
type View = 'home' | 'chapters' | 'practice' | 'library' | 'progress' | 'result';
const shortcutModifier = navigator.platform.startsWith('Mac') ? '⌥' : 'Alt';
function readSaved(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }
function savedSelection() {
  try {
    const value = JSON.parse(readSaved('yujian-selection') ?? '{}');
    return { scene: scenes.find(s => s.id === value.scene)?.id ?? 'travel', level: levels.find(l => l.id === value.level)?.id ?? 'beginner' };
  } catch { return { scene: 'travel' as SceneId, level: 'beginner' as LevelId }; }
}

export default function App() {
  const [view, setView] = useState<View>('home');
  const [scene, setScene] = useState<SceneId>(() => savedSelection().scene);
  const [level, setLevel] = useState<LevelId>(() => savedSelection().level);
  const [chapterNumber, setChapterNumber] = useState(1);
  const [progress, setProgress] = useState(() => loadCourseProgress(readSaved('yujian-course-v2'), readSaved('yujian-progress')));
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null);
  const [index, setIndex] = useState(0);
  const [values, setValues] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<'idle' | 'error' | 'success'>('idle');
  const [hint, setHint] = useState(0);
  const [assisted, setAssisted] = useState(false);
  const [sound, setSound] = useState(() => readSaved('yujian-mechanical-sound') !== 'off');
  const [soundStyle, setSoundStyle] = useState<MechanicalSound>(() => mechanicalSounds.find(s => s.id === readSaved('yujian-mechanical-style'))?.id ?? 'blue');
  const [notice, setNotice] = useState('');
  const [storageWarning, setStorageWarning] = useState(false);
  const [search, setSearch] = useState('');
  const [libraryScene, setLibraryScene] = useState<SceneId | 'all'>('all');
  const [libraryLevel, setLibraryLevel] = useState<LevelId | 'all'>('all');
  const [libraryPage, setLibraryPage] = useState(0);
  const inputs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const answerButton = useRef<HTMLButtonElement>(null);
  const hintButton = useRef<HTMLButtonElement>(null);
  const speechButton = useRef<HTMLButtonElement>(null);
  const auditionId = useRef(0);
  const courseGroup = chapters.filter(c => c.scene === scene && c.level === level);
  const selectedChapter = courseGroup.find(c => c.number === chapterNumber) ?? courseGroup[0];
  const current = activeChapter?.sentences[index];
  const words = current ? wordsOf(current.en) : [];
  const results = checkWords(values, words);
  const completed = completedIds(progress);
  const run = activeChapter ? progress.runs[activeChapter.id] ?? [] : [];
  const clearedCount = chapters.filter(c => isChapterCleared(c, completed)).length;
  const filtered = view === 'library' ? sentences.filter(s =>
    (libraryScene === 'all' || s.scene === libraryScene) &&
    (libraryLevel === 'all' || s.level === libraryLevel) &&
    `${s.zh} ${s.en} ${s.topic}`.toLowerCase().includes(search.trim().toLowerCase())) : [];
  const pageCount = Math.max(1, Math.ceil(filtered.length / 20));
  const visiblePage = Math.min(libraryPage, pageCount - 1);

  useEffect(() => {
    try { localStorage.setItem('yujian-course-v2', JSON.stringify(progress)); } catch { setStorageWarning(true); }
  }, [progress]);
  useEffect(() => {
    try { localStorage.setItem('yujian-selection', JSON.stringify({ scene, level })); } catch { setStorageWarning(true); }
  }, [scene, level]);
  useEffect(() => {
    try { localStorage.setItem('yujian-mechanical-sound', sound ? 'on' : 'off'); } catch { setStorageWarning(true); }
  }, [sound]);
  useEffect(() => {
    try { localStorage.setItem('yujian-mechanical-style', soundStyle); } catch { setStorageWarning(true); }
  }, [soundStyle]);
  useEffect(() => {
    setLibraryPage(0);
  }, [search, libraryScene, libraryLevel]);
  useEffect(() => {
    if (view === 'practice' && current) {
      setValues(Array(wordsOf(current.en).length).fill(''));
      setFeedback('idle'); setHint(0); setAssisted(false); setNotice('');
      if (window.matchMedia('(pointer: fine)').matches) inputs.current[0]?.focus({ preventScroll: true });
    }
    window.speechSynthesis?.cancel();
  }, [view, current?.id]);
  useEffect(() => {
    if (view !== 'practice') return;
    const onShortcut = (event: globalThis.KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph')) return;
      const button = event.code === 'KeyH' ? hintButton.current : event.code === 'KeyP' ? speechButton.current : null;
      if (!button) return;
      event.preventDefault(); event.stopPropagation();
      if (!event.repeat) button.click();
    };
    document.addEventListener('keydown', onShortcut, true);
    return () => document.removeEventListener('keydown', onShortcut, true);
  }, [view]);

  function navigate(next: View) {
    auditionId.current++;
    window.speechSynthesis?.cancel(); setNotice(''); setView(next);
    window.scrollTo({ top: 0 });
  }
  function selectScene(value: SceneId) { setScene(value); setChapterNumber(1); }
  function selectLevel(value: LevelId) { setLevel(value); setChapterNumber(1); }
  function startChapter(chapter: Chapter) {
    const oldRun = progress.runs[chapter.id] ?? [];
    const nextIndex = firstUnanswered(chapter, oldRun);
    if (nextIndex < 0) {
      setProgress(p => ({ ...p, runs: { ...p.runs, [chapter.id]: [] } }));
      setIndex(0);
    } else setIndex(nextIndex);
    setActiveChapter(chapter); setScene(chapter.scene); setLevel(chapter.level); setChapterNumber(chapter.number);
    if (sound) void prepareAudio(soundStyle);
    navigate('practice');
  }
  function focusWord(position: number, end = false) {
    const input = inputs.current[position];
    input?.focus({ preventScroll: window.matchMedia('(pointer: fine)').matches });
    if (input && end) input.setSelectionRange(input.value.length, input.value.length);
  }
  function previewSound(style = soundStyle) {
    const request = ++auditionId.current;
    void prepareAudio(style).then(() => {
      if (request === auditionId.current) playKeySound(.85, 'key', style);
    });
  }
  function checkAnswer(event: FormEvent) {
    event.preventDefault();
    if (!current || !activeChapter) return;
    if (feedback === 'success') {
      const next = firstUnanswered(activeChapter, run);
      if (next < 0) navigate('result');
      else setIndex(next);
      return;
    }
    if (results.every(Boolean)) {
      setFeedback('success');
      setProgress(p => completeSentence(p, activeChapter, current.id, assisted));
      if (sound) playSuccessSound(0.8);
      answerButton.current?.focus({ preventScroll: true });
    } else {
      setFeedback('error');
      const wrong = results.findIndex(correct => !correct);
      focusWord(wrong); inputs.current[wrong]?.select();
    }
  }
  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>, position: number) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.key === 'Process') {
      if (event.key === 'Enter') event.preventDefault();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
      return;
    }
    if (feedback === 'success') return;
    if (event.key === ' ') {
      event.preventDefault();
      if (sound && !event.repeat) playKeySound(0.85, 'space', soundStyle);
      if (values[position]?.trim() && position < words.length - 1) focusWord(position + 1);
    } else if (event.key === 'Backspace' && !values[position] && position > 0) {
      event.preventDefault();
      if (sound && !event.repeat) playKeySound(0.85, 'key', soundStyle);
      focusWord(position - 1, true);
    } else if (event.key === 'ArrowLeft' && event.currentTarget.selectionStart === 0 && position > 0) {
      event.preventDefault(); focusWord(position - 1, true);
    } else if (event.key === 'ArrowRight' && event.currentTarget.selectionStart === event.currentTarget.value.length && position < words.length - 1) {
      event.preventDefault(); focusWord(position + 1);
    }
  }
  function updateWords(text: string, position: number) {
    if (feedback === 'success') return;
    const chunks = text.trim().split(/\s+/);
    setValues(old => {
      const next = [...old];
      chunks.slice(0, words.length - position).forEach((chunk, offset) => { next[position + offset] = chunk; });
      return next;
    });
    if (chunks.length > 1 || /\s$/.test(text)) focusWord(Math.min(position + chunks.length - (/\s$/.test(text) ? 0 : 1), words.length - 1));
  }
  function showHint() {
    setHint(h => Math.min(2, h + 1)); setAssisted(true);
    focusWord(Math.max(0, results.findIndex(value => !value)));
  }
  function speak() {
    if (!current) return;
    if (!('speechSynthesis' in window)) { setNotice('当前浏览器不支持朗读。'); return; }
    setAssisted(true); setNotice(''); window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(current.en);
    utterance.lang = 'en-US'; utterance.rate = 0.85;
    const voices = window.speechSynthesis.getVoices();
    utterance.voice = voices.find(v => v.lang === 'en-US' && v.localService) ?? voices.find(v => v.lang.startsWith('en')) ?? null;
    utterance.onerror = event => { if (event.error !== 'interrupted' && event.error !== 'canceled') setNotice('英文语音暂时不可用。'); };
    window.speechSynthesis.speak(utterance);
    if (feedback !== 'success') focusWord(Math.max(0, results.findIndex(value => !value)));
  }
  function filters() {
    return <div className="course-filters">
      <div className="scene-tabs" aria-label="选择场景">{scenes.map(s => { const Icon = s.icon; return <button key={s.id} className={scene === s.id ? 'selected' : ''} aria-pressed={scene === s.id} onClick={() => selectScene(s.id)}><Icon size={21} />{s.label}</button>; })}</div>
      <div className="level-tabs" aria-label="选择难度">{levels.map(l => <button key={l.id} className={level === l.id ? 'selected' : ''} aria-pressed={level === l.id} onClick={() => selectLevel(l.id)}>{l.label}</button>)}</div>
    </div>;
  }
  function pageHeader(title: string) {
    return <header className="page-header"><button className="back-button" onClick={() => navigate('home')}><ArrowLeft size={19} />返回首页</button><h1>{title}</h1><div className="header-spacer" /></header>;
  }

  if (view === 'home') return <main className="home-page">
    <h1 className="home-brand" aria-label="sheyla.english"><img src="/favicon.svg" alt="" /><span>sheyla.<span className="home-brand-english">english</span></span></h1>
    <nav className="home-menu" aria-label="首页">
      <button className="home-button primary" onClick={() => navigate('chapters')}><Keyboard size={27} strokeWidth={1.6} /><span>场景练习</span></button>
      <button className="home-button" onClick={() => navigate('library')}><BookOpen size={27} strokeWidth={1.6} /><span>句子手册</span></button>
      <button className="home-button" onClick={() => navigate('progress')}><TrendingUp size={27} strokeWidth={1.6} /><span>我的进度</span></button>
    </nav>
  </main>;

  if (view === 'practice' && activeChapter && current) return <main className="practice-page">
    <form className="practice-form" onSubmit={checkAnswer}>
      <header className="exercise-progress"><div className="progress-track" role="progressbar" aria-label="答题进度" aria-valuemin={0} aria-valuemax={20} aria-valuenow={run.length}><span style={{ width: `${run.length * 5}%` }} /></div><span>{run.length}<i> / 20</i></span></header>
      <section className="exercise-content" key={current.id}>
        <h1 className={current.zh.length > 30 ? 'long-prompt' : ''}>{current.zh}</h1>
        <div className="word-inputs" role="group" aria-label="英文答案，每条横线一个单词">{words.map((word, position) => {
          const clean = word.replace(/[.,!?;:]+$/, '');
          const punctuation = word.slice(clean.length);
          const invalid = feedback === 'error' && !results[position];
          return <div className={`word-slot ${invalid ? 'wrong' : ''} ${feedback === 'success' ? 'correct' : ''}`} key={position} style={{ '--word-length': Math.max(2, clean.length + .4, (values[position]?.length ?? 0) + .4) } as CSSProperties}>
            <span className="word-size" aria-hidden="true">{values[position] || '\u00a0'}</span>
            <textarea rows={1} wrap="soft" ref={el => { inputs.current[position] = el; }} aria-label={`第 ${position + 1} 个英文单词`} aria-invalid={invalid} aria-describedby="answer-status" value={values[position] ?? ''} readOnly={feedback === 'success'} placeholder={hint ? clean[0] : ''} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} inputMode="text" onKeyDown={event => handleKey(event, position)} onChange={event => {
              if (sound && !(event.nativeEvent as InputEvent).isComposing) playKeySound(.85, 'key', soundStyle);
              updateWords(event.target.value, position);
            }} onPaste={event => { event.preventDefault(); if (feedback !== 'success') { setAssisted(true); updateWords(event.clipboardData.getData('text'), position); } }} />
            {punctuation && <span className="punctuation">{punctuation}</span>}
          </div>;
        })}</div>
        <div id="answer-status" className={`answer-status ${feedback}`} role="status" aria-live="polite">{feedback === 'success' ? <><Check size={19} />回答正确</> : feedback === 'error' ? `还有 ${results.filter(r => !r).length} 个单词需要修改` : null}</div>
        {hint === 2 && feedback !== 'success' && <p className="revealed-answer">{current.en}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
      </section>
      <footer className="exercise-toolbar">
        <div className="sound-controls">
          <label className="sound-switch"><Keyboard size={20} /><span>键盘声音</span><input type="checkbox" role="switch" aria-label="机械键盘声音" checked={sound} onChange={e => { auditionId.current++; setSound(e.target.checked); if (e.target.checked) previewSound(); }} /><i aria-hidden="true" /></label>
          <select className="sound-select" aria-label="机械键盘音色" value={soundStyle} onChange={e => { const style = e.target.value as MechanicalSound; auditionId.current++; setSoundStyle(style); if (sound) previewSound(style); }}>{mechanicalSounds.map(style => <option key={style.id} value={style.id}>{style.label}</option>)}</select>
          <button type="button" className="sound-preview" aria-label="试听机械键盘" title="试听" onClick={() => previewSound()}><Volume2 size={19} /></button>
        </div>
        <div className="exercise-actions">
          <button type="button" ref={hintButton} onClick={showHint} disabled={feedback === 'success' || hint === 2} aria-keyshortcuts="Alt+H" title="给点提示（Option / Alt + H）"><Lightbulb size={20} />给点提示<kbd className="shortcut-key" aria-hidden="true">{shortcutModifier}H</kbd></button>
          <button type="button" ref={speechButton} onClick={speak} aria-keyshortcuts="Alt+P" title="听听声音（Option / Alt + P）"><Volume2 size={20} />听听声音<kbd className="shortcut-key" aria-hidden="true">{shortcutModifier}P</kbd></button>
          <button type="submit" ref={answerButton} className="primary-button">{feedback === 'success' ? (run.length === 20 ? '完成关卡' : '下一句') : '检查答案'}<ArrowRight size={19} /></button>
          <button type="button" onClick={() => navigate('chapters')}><LogOut size={19} />退出游戏</button>
        </div>
      </footer>
    </form>
  </main>;

  if (view === 'result' && activeChapter) return <main className="result-page"><section className="result-card"><span className="trophy"><Trophy size={39} /></span><h1>通关成功</h1><p>{scenes.find(s => s.id === activeChapter.scene)?.label} · {levels.find(l => l.id === activeChapter.level)?.label} · 第 {activeChapter.number} 关</p><strong>20 / 20</strong><div className="result-actions"><button className="outline-button" onClick={() => navigate('chapters')}>返回关卡</button>{activeChapter.number < 10 ? <button className="primary-button" onClick={() => startChapter(chapters.find(c => c.scene === activeChapter.scene && c.level === activeChapter.level && c.number === activeChapter.number + 1)!)}>下一关<ArrowRight size={19} /></button> : <button className="primary-button" onClick={() => navigate('home')}>返回首页<ArrowRight size={19} /></button>}</div></section></main>;

  return <main className={`content-page ${view === 'library' ? 'library-page' : ''}`}>
    {pageHeader(view === 'chapters' ? '场景练习' : view === 'library' ? '句子手册' : '我的进度')}
    {view === 'chapters' && <>
      {filters()}
      <div className="chapter-grid" aria-label="关卡">{courseGroup.map(chapter => {
        const cleared = isChapterCleared(chapter, completed);
        const count = chapter.sentences.filter(s => completed.has(s.id)).length;
        return <button key={chapter.id} className={`chapter-card ${chapter.number === chapterNumber ? 'selected' : ''} ${cleared ? 'cleared' : ''}`} aria-label={`第 ${chapter.number} 关 ${chapter.title}${cleared ? '，已通关' : ''}`} aria-pressed={chapter.number === chapterNumber} onClick={() => setChapterNumber(chapter.number)}>
          <span className="chapter-top"><span>第 {String(chapter.number).padStart(2, '0')} 关</span>{cleared ? <Check size={20} /> : <span className="chapter-select" />}</span>
          <strong>{chapter.title}</strong><span className="chapter-count">{cleared ? '已通关' : `${count} / 20`}</span>
        </button>;
      })}</div>
      <div className="start-row"><button className="primary-button start-button" onClick={() => startChapter(selectedChapter)}>{(progress.runs[selectedChapter.id]?.length ?? 0) === 20 ? '重新练习' : (progress.runs[selectedChapter.id]?.length ?? 0) > 0 ? '继续练习' : '开始练习'}<ArrowRight size={21} /></button></div>
    </>}
    {view === 'library' && <>
      <div className="library-tools"><label className="search-box"><Search size={20} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索句子" aria-label="搜索句子" /></label><select value={libraryScene} onChange={e => setLibraryScene(e.target.value as SceneId | 'all')} aria-label="句子场景"><option value="all">全部场景</option>{scenes.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select><select value={libraryLevel} onChange={e => setLibraryLevel(e.target.value as LevelId | 'all')} aria-label="句子难度"><option value="all">全部难度</option>{levels.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></div>
      <div className="library-count">共 {filtered.length} 句</div>
      <section className="sentence-list">{filtered.slice(visiblePage * 20, visiblePage * 20 + 20).map(sentence => <article key={sentence.id}><div><span className="sentence-meta">{scenes.find(s => s.id === sentence.scene)?.label} · {levels.find(l => l.id === sentence.level)?.label} · 第 {sentence.chapterNumber} 关</span><h2>{sentence.zh}</h2><p>{sentence.en}</p></div><button className="icon-button" aria-label={`练习本关：${sentence.topic}`} onClick={() => startChapter(chapters.find(c => c.id === sentence.chapterId)!)}><ArrowRight size={21} /></button></article>)}{!filtered.length && <p className="empty-state">没有找到匹配的句子</p>}</section>
      <div className="pagination"><button className="icon-button" aria-label="上一页" disabled={visiblePage === 0} onClick={() => { setLibraryPage(visiblePage - 1); window.scrollTo({ top: 0 }); }}><ChevronLeft size={21} /></button><span>{visiblePage + 1} / {pageCount}</span><button className="icon-button" aria-label="下一页" disabled={visiblePage + 1 >= pageCount} onClick={() => { setLibraryPage(visiblePage + 1); window.scrollTo({ top: 0 }); }}><ChevronRight size={21} /></button></div>
    </>}
    {view === 'progress' && <>
      <div className="stats-grid"><div><span>已通关</span><strong>{clearedCount}<small> / 90 关</small></strong></div><div><span>已完成</span><strong>{completed.size}<small> / 1800 句</small></strong></div><div><span>今日练习</span><strong>{new Set(progress.completions.filter(c => c.day === localDay()).map(c => c.id)).size}<small> 句</small></strong></div></div>
      <div className="progress-grid">{scenes.map(s => <section className="progress-scene" key={s.id}><h2><s.icon size={23} />{s.label}</h2>{levels.map(l => {
        const group = chapters.filter(c => c.scene === s.id && c.level === l.id);
        const count = group.filter(c => isChapterCleared(c, completed)).length;
        return <button key={l.id} className="course-progress-row" onClick={() => { setScene(s.id); setLevel(l.id); setChapterNumber(1); navigate('chapters'); }}><span>{l.label}</span><div className="progress-track"><span style={{ width: `${count * 10}%` }} /></div><span>{count} / 10</span><ChevronRight size={17} /></button>;
      })}</section>)}</div>
    </>}
    {storageWarning && <p className="notice" role="status">浏览器存储不可用，当前进度暂时无法保存。</p>}
  </main>;
}
