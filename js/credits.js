/* Only one pronunciation plays at a time on the credits page. */
document.addEventListener('play', function (event) {
  if (event.target.tagName !== 'AUDIO') return;
  document.querySelectorAll('audio').forEach(function (audio) {
    if (audio !== event.target) audio.pause();
  });
}, true);
