(function () {
  'use strict';

  const data = window.SOUND_PAIRS_DATA;
  if (!data || !window.SoundPairsGame) return;
  const game = new window.SoundPairsGame.ListeningGame(data.pairs);
  const words = new Map(data.pairs.flatMap(pair => pair.words.map(word => [word.id, word])));
  const wordTones = new Map(data.pairs.flatMap(pair => pair.words.map((word, index) => [word.id, index ? 'tone-short' : 'tone-long'])));
  const selectedVersions = Object.create(null);
  const $ = id => document.getElementById(id);
  const modes = ['intro', 'practice', 'quiz'];
  let mode = 'intro';
  let noticeTimeout;
  let artClipId = 0;

  function icon(name, className = '') {
    return `<svg class="icon ${className}" aria-hidden="true"><use href="#icon-${name}"/></svg>`;
  }

  function art(wordId, className = 'word-art') {
    const word = words.get(wordId);
    const sheet = word.artSheet ? data.artSheets[word.artSheet] : data.art;
    const cell = sheet.cells[word.artIndex];
    const clipId = `art-clip-${++artClipId}`;
    return `<span class="${className}" aria-hidden="true"><svg viewBox="${cell.x} ${cell.y} ${cell.width} ${cell.height}" focusable="false"><defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><rect x="${cell.x}" y="${cell.y}" width="${cell.width}" height="${cell.height}"/></clipPath></defs><image href="${sheet.file}" width="${sheet.width}" height="${sheet.height}" clip-path="url(#${clipId})"/></svg></span>`;
  }

  function notify(message) {
    clearTimeout(noticeTimeout);
    $('audio-notice').textContent = message;
    $('audio-notice').hidden = false;
    noticeTimeout = setTimeout(() => { $('audio-notice').hidden = true; }, 6500);
  }

  class Playback {
    constructor() {
      this.audio = null;
      this.generation = 0;
      this.cleanup = null;
    }

    stop() {
      this.generation += 1;
      if (this.audio) {
        this.audio.pause();
        this.audio.removeAttribute('src');
        this.audio.load();
        this.audio = null;
      }
      if (this.cleanup) this.cleanup();
      this.cleanup = null;
    }

    play(recording, callbacks = {}) {
      this.stop();
      const generation = this.generation;
      const audio = new Audio(recording.file);
      this.audio = audio;
      this.cleanup = callbacks.onStop || null;
      const current = () => generation === this.generation;
      let failed = false;
      const fail = () => {
        if (!current() || failed) return;
        failed = true;
        if (callbacks.onStop) callbacks.onStop();
        if (callbacks.onError) callbacks.onError();
        notify('That recording couldn’t play. Try replaying it or choose another recording in Listen & learn.');
      };
      audio.addEventListener('playing', () => {
        if (!current()) return;
        $('audio-notice').hidden = true;
        if (callbacks.onStart) callbacks.onStart();
      });
      audio.addEventListener('ended', () => {
        if (!current()) return;
        if (callbacks.onStop) callbacks.onStop();
        this.cleanup = null;
      });
      audio.addEventListener('error', fail);
      audio.preload = 'auto';
      try {
        const request = audio.play();
        if (request && typeof request.catch === 'function') {
          request.catch(error => { if (error.name !== 'AbortError') fail(); });
        }
      } catch (_) {
        fail();
      }
    }
  }

  const playback = new Playback();

  function versionMarkup(word) {
    if (word.recordings.length < 2) return '<span class="single-recording" aria-hidden="true"></span>';
    return `<div class="recording-picker" role="group" aria-label="Recordings of ${word.word}">` +
      word.recordings.map((recording, index) =>
        `<button class="version-button" type="button" data-version="${index}" data-word="${word.id}" aria-label="Play recording ${index + 1} of ${word.recordings.length} for ${word.word}" title="Recording ${index + 1} of ${word.recordings.length}" aria-pressed="${index === 0}"><span class="version-diamond" aria-hidden="true"></span></button>`
      ).join('') + '</div>';
  }

  function renderPractice() {
    $('pair-grid').innerHTML = data.pairs.map(pair =>
      `<article class="pair-row" role="listitem" data-pair="${pair.id}" data-search="${pair.words.map(word => word.word).join(' ')}" aria-label="${pair.words.map(word => word.word).join(' and ')}">` +
      pair.words.map((word, index) =>
        `<div class="word-cell"><button id="word-${word.id}" class="word-play ${index ? 'tone-short' : 'tone-long'}" type="button" data-play-word="${word.id}" aria-label="Play ${word.word}" aria-pressed="false">` +
        art(word.id) + `<span class="word-caption"><span class="word-label">${word.word}</span><span class="word-ipa">${word.ipa}</span></span>` +
        icon('speaker', 'word-speaker') + '</button>' + versionMarkup(word) + '</div>'
      ).join('') + '</article>'
    ).join('');

    $('pair-grid').addEventListener('click', event => {
      const versionButton = event.target.closest('[data-version]');
      if (versionButton) {
        const wordId = versionButton.dataset.word;
        selectedVersions[wordId] = Number(versionButton.dataset.version);
        versionButton.closest('.recording-picker').querySelectorAll('button').forEach(button => {
          button.setAttribute('aria-pressed', String(button === versionButton));
        });
        playPracticeWord(wordId);
        return;
      }
      const button = event.target.closest('[data-play-word]');
      if (button) playPracticeWord(button.dataset.playWord);
    });

    $('pair-search').addEventListener('input', () => {
      const query = $('pair-search').value.trim().toLowerCase();
      let visible = 0;
      $('pair-grid').querySelectorAll('.pair-row').forEach(row => {
        row.hidden = !row.dataset.search.includes(query);
        if (!row.hidden) visible += 1;
      });
      $('empty-search').hidden = visible > 0;
    });
  }

  function renderIntroPair() {
    $('intro-pair').innerHTML = ['beach', 'bitch'].map((wordId, index) => {
      const word = words.get(wordId);
      return `<button id="intro-word-${wordId}" class="word-play ${index ? 'tone-short' : 'tone-long'}" type="button" data-intro-word="${wordId}" aria-label="Play ${word.word}" aria-pressed="false">` +
        art(wordId) + `<span class="word-caption"><span class="word-label">${word.word}</span><span class="word-ipa">${word.ipa}</span></span>` +
        icon('speaker', 'word-speaker') + '</button>';
    }).join('');
    $('intro-pair').addEventListener('click', event => {
      const button = event.target.closest('[data-intro-word]');
      if (!button) return;
      const word = words.get(button.dataset.introWord);
      const other = words.get(word.id === 'beach' ? 'bitch' : 'beach');
      const recording = word.recordings.find(item => other.recordings.some(candidate => candidate.speaker === item.speaker)) || word.recordings[0];
      playPracticeWord(word.id, button, recording);
    });
  }

  function playPracticeWord(wordId, buttonOverride = null, recordingOverride = null) {
    const word = words.get(wordId);
    const index = selectedVersions[wordId] || 0;
    const button = buttonOverride || $(`word-${wordId}`);
    playback.stop();
    button.classList.add('is-loading');
    const clear = () => {
      button.classList.remove('is-loading', 'is-playing');
      button.setAttribute('aria-pressed', 'false');
    };
    playback.play(recordingOverride || word.recordings[index], {
      onStart() {
        button.classList.remove('is-loading');
        button.classList.add('is-playing');
        button.setAttribute('aria-pressed', 'true');
        $('playback-announcement').textContent = recordingOverride ? `Playing ${word.word}.` : `Playing ${word.word}, recording ${index + 1} of ${word.recordings.length}.`;
      },
      onStop: clear,
    });
  }

  function renderScore() {
    const score = game.stats();
    $('score-correct').innerHTML = `${score.correct} <small>/ ${score.attempts}</small>`;
    $('score-accuracy').textContent = score.accuracy === null ? '—' : `${score.accuracy}%`;
    $('score-streak').textContent = score.streak;
  }

  function renderRound(round) {
    $('round-label').textContent = `Round ${round.id}`;
    $('quiz-play').classList.remove('is-loading', 'is-playing');
    $('quiz-play-label').textContent = 'Play the word';
    $('quiz-play').removeAttribute('aria-busy');
    $('compare-word').classList.remove('is-loading', 'is-playing');
    $('compare-word').removeAttribute('aria-busy');
    $('quiz-hint').textContent = 'Listen first. You can replay as often as you like.';
    $('quiz-choices').innerHTML = round.choices.map((word, index) =>
      `<button class="answer-button ${wordTones.get(word.id)}" type="button" data-answer="${word.id}" disabled aria-label="${word.word}"><span class="answer-key" aria-hidden="true">${index + 1}</span>` +
      art(word.id) + `<span class="word-label">${word.word}</span><span class="word-ipa">${word.ipa}</span><span class="answer-result" aria-hidden="true"></span></button>`
    ).join('');
    $('quiz-feedback').className = 'quiz-feedback';
    $('quiz-feedback').querySelector('.feedback-symbol').innerHTML = '';
    $('feedback-title').textContent = 'Your ears, your pace.';
    $('feedback-detail').textContent = 'Play the word to unlock the two choices.';
    $('next-round').disabled = true;
    $('round-actions').classList.add('is-awaiting-answer');
    $('round-actions').inert = true;
    $('compare-word').disabled = true;
    renderScore();
  }

  function nextRound(focusPlay = true) {
    playback.stop();
    renderRound(game.nextRound());
    if (focusPlay) $('quiz-play').focus({ preventScroll: true });
  }

  function playQuizWord() {
    if (!game.round) nextRound(false);
    const round = game.round;
    const button = $('quiz-play');
    playback.stop();
    button.classList.add('is-loading');
    button.setAttribute('aria-busy', 'true');
    $('quiz-play-label').textContent = round.answered ? 'Play again' : 'Loading…';
    const clear = () => {
      button.classList.remove('is-loading', 'is-playing');
      button.removeAttribute('aria-busy');
      if (game.round && game.round.id === round.id) $('quiz-play-label').textContent = 'Play again';
    };
    playback.play(round.recording, {
      onStart() {
        if (!game.round || game.round.id !== round.id || mode !== 'quiz') return;
        game.markHeard(round.id);
        button.classList.remove('is-loading');
        button.classList.add('is-playing');
        button.removeAttribute('aria-busy');
        $('quiz-play-label').textContent = round.answered ? 'Play again' : 'Listen closely…';
        $('playback-announcement').textContent = 'The mystery word is playing.';
        if (!round.answered) {
          $('quiz-choices').querySelectorAll('button').forEach(choice => { choice.disabled = false; });
          $('quiz-hint').textContent = 'Which of these two words did you hear?';
          $('feedback-title').textContent = 'What did you hear?';
          $('feedback-detail').textContent = 'Choose a word below the play button, or listen again.';
        } else {
          $('quiz-hint').textContent = 'Replay the same recording whenever you like.';
        }
      },
      onStop: clear,
      onError() {
        $('quiz-play-label').textContent = 'Try again';
        if (!round.heard) {
          $('feedback-title').textContent = 'Let’s get the audio playing first.';
          $('feedback-detail').textContent = 'No answer has been scored. Try replaying the recording.';
        }
      },
    });
  }

  function chooseAnswer(wordId) {
    const result = game.answer(wordId);
    if (!result.accepted) return;
    playback.stop();
    const round = game.round;
    $('quiz-choices').querySelectorAll('button').forEach(button => {
      const isTarget = button.dataset.answer === round.target.id;
      const isSelected = button.dataset.answer === wordId;
      button.disabled = true;
      button.classList.add('has-result');
      button.classList.add(isTarget ? 'is-correct' : isSelected ? 'is-wrong' : 'is-other');
      if (isTarget) button.querySelector('.answer-result').innerHTML = icon('check');
      else if (isSelected) button.querySelector('.answer-result').innerHTML = icon('cross');
    });
    $('quiz-feedback').className = `quiz-feedback ${result.correct ? 'is-correct' : 'is-wrong'}`;
    $('quiz-feedback').querySelector('.feedback-symbol').innerHTML = icon(result.correct ? 'check' : 'cross');
    $('feedback-title').textContent = result.correct ? `You got it — ${round.target.word}!` : `That was “${round.target.word}”.`;
    $('feedback-detail').textContent = result.correct
      ? 'Nice listening. Replay it, compare the other word, or try a new pair.'
      : `You chose “${words.get(wordId).word}”. Compare the two, then give your ears another go.`;
    $('quiz-hint').textContent = 'Replay the same recording whenever you like.';
    $('quiz-play-label').textContent = 'Play again';
    $('round-actions').classList.remove('is-awaiting-answer');
    $('round-actions').inert = false;
    $('compare-word').disabled = false;
    $('next-round').disabled = false;
    renderScore();
    $('next-round').focus({ preventScroll: true });
  }

  function compareWord() {
    const round = game.round;
    if (!round || !round.answered) return;
    const other = round.pair.words.find(word => word.id !== round.target.id);
    const recording = other.recordings.find(item => item.speaker === round.recording.speaker) || other.recordings[0];
    const button = $('compare-word');
    playback.stop();
    button.classList.add('is-loading');
    button.setAttribute('aria-busy', 'true');
    playback.play(recording, {
      onStart() {
        button.classList.remove('is-loading');
        button.classList.add('is-playing');
        button.removeAttribute('aria-busy');
        $('playback-announcement').textContent = `Playing the other word: ${other.word}.`;
        $('quiz-hint').textContent = `Comparing “${other.word}”. “Play again” replays “${round.target.word}”.`;
      },
      onStop() {
        button.classList.remove('is-loading', 'is-playing');
        button.removeAttribute('aria-busy');
      },
    });
  }

  function setMode(next, updateHash = true, focus = false) {
    if (!modes.includes(next)) next = 'intro';
    playback.stop();
    mode = next;
    document.body.classList.toggle('quiz-active', mode === 'quiz');
    for (const name of modes) {
      $(name).hidden = name !== mode;
      const tab = $(`tab-${name}`);
      tab.classList.toggle('is-active', name === mode);
      tab.setAttribute('aria-selected', String(name === mode));
      tab.tabIndex = name === mode ? 0 : -1;
    }
    if (mode === 'quiz' && !game.round) nextRound(false);
    if (updateHash) {
      try { window.history.replaceState(null, '', `#${mode}`); }
      catch (_) { window.location.hash = mode; }
    }
    if (focus) $(`tab-${mode}`).focus({ preventScroll: true });
  }

  document.querySelectorAll('[data-art]').forEach(node => { node.innerHTML = art(node.dataset.art, 'hero-art'); });
  renderIntroPair();
  renderPractice();
  document.querySelectorAll('[data-mode]').forEach(tab => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
    tab.addEventListener('keydown', event => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const index = modes.indexOf(tab.dataset.mode);
        const step = event.key === 'ArrowRight' ? 1 : -1;
        const target = event.key === 'Home' ? modes[0] : event.key === 'End' ? modes[modes.length - 1] : modes[(index + step + modes.length) % modes.length];
        setMode(target, true, true);
      }
    });
  });
  document.querySelectorAll('[data-go]').forEach(button => {
    button.addEventListener('click', () => {
      const target = button.dataset.go;
      setMode(target);
      $(target === 'quiz' ? 'quiz-play' : `tab-${target}`).focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  });
  $('try-game').addEventListener('click', () => {
    setMode('quiz');
    $('quiz-play').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  });
  $('quiz-play').addEventListener('click', playQuizWord);
  $('quiz-choices').addEventListener('click', event => {
    const button = event.target.closest('[data-answer]');
    if (button && !button.disabled) chooseAnswer(button.dataset.answer);
  });
  $('next-round').addEventListener('click', () => {
    if (game.round && game.round.answered) nextRound();
  });
  $('compare-word').addEventListener('click', compareWord);
  $('reset-score').addEventListener('click', () => {
    game.resetScore();
    nextRound();
  });
  window.addEventListener('hashchange', () => setMode(window.location.hash.slice(1), false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) playback.stop(); });
  window.addEventListener('pagehide', () => playback.stop());
  document.addEventListener('keydown', event => {
    if (mode !== 'quiz' || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const tag = event.target.tagName;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || event.target.isContentEditable) return;
    if (event.code === 'Space') {
      if (event.target.closest('button, a')) return;
      event.preventDefault();
      playQuizWord();
    } else if (event.key === '1' || event.key === '2') {
      const round = game.round;
      if (round && !round.answered && round.heard) chooseAnswer(round.choices[Number(event.key) - 1].id);
    } else if (event.key.toLowerCase() === 'n' && game.round && game.round.answered) {
      event.preventDefault();
      nextRound();
    }
  });

  setMode(window.location.hash.slice(1) || 'intro', false);
})();
