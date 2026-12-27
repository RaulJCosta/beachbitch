(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SoundPairsGame = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  class ListeningGame {
    constructor(pairs, random = Math.random) {
      if (!Array.isArray(pairs) || !pairs.length) throw new Error('No word pairs are available.');
      for (const pair of pairs) {
        if (pair.words.length !== 2 || pair.words.some(word => !word.recordings.length)) {
          throw new Error('Each pair needs two words with at least one recording.');
        }
      }
      this.pairs = pairs;
      this.random = random;
      this.sequence = 0;
      this.round = null;
      this.resetScore();
    }

    pick(items) {
      const index = Math.min(items.length - 1, Math.max(0, Math.floor(this.random() * items.length)));
      return items[index];
    }

    nextRound() {
      const candidates = this.pairs.length > 1 && this.round
        ? this.pairs.filter(pair => pair.id !== this.round.pair.id)
        : this.pairs;
      const pair = this.pick(candidates);
      const target = this.pick(pair.words);
      const recording = this.pick(target.recordings);
      const choices = this.random() < 0.5 ? [...pair.words] : [...pair.words].reverse();
      this.round = {
        id: ++this.sequence,
        pair, target, recording, choices,
        heard: false, answered: false, selectedWord: null, correct: null,
      };
      return this.round;
    }

    markHeard(roundId) {
      if (!this.round || this.round.id !== roundId || this.round.answered) return false;
      this.round.heard = true;
      return true;
    }

    answer(wordId) {
      const round = this.round;
      if (!round || round.answered) return { accepted: false, reason: 'already-answered' };
      if (!round.heard) return { accepted: false, reason: 'listen-first' };
      if (!round.choices.some(word => word.id === wordId)) return { accepted: false, reason: 'invalid-choice' };
      round.answered = true;
      round.selectedWord = wordId;
      round.correct = wordId === round.target.id;
      this.attempts += 1;
      if (round.correct) {
        this.correct += 1;
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
      } else {
        this.streak = 0;
      }
      return { accepted: true, correct: round.correct, target: round.target, stats: this.stats() };
    }

    resetScore() {
      this.correct = 0;
      this.attempts = 0;
      this.streak = 0;
      this.bestStreak = 0;
    }

    stats() {
      return {
        correct: this.correct,
        attempts: this.attempts,
        streak: this.streak,
        bestStreak: this.bestStreak,
        accuracy: this.attempts ? Math.round(100 * this.correct / this.attempts) : null,
      };
    }
  }

  return { ListeningGame };
});
