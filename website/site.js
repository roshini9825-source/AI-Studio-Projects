(function () {
  var cfg = window.GAMING VERSE || {}; var configured = cfg.repo && cfg.repo.indexOf('REPLACE_') !== 0;
  var base = configured ? 'https://github.com/' + cfg.repo : null;
  function link(id, url) { var a = document.getElementById(id); if (!a || !url) return; a.href = url; a.removeAttribute('aria-disabled'); a.rel = 'noopener noreferrer'; }
  fetch('version.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (v) {
    document.querySelectorAll('[data-v]').forEach(function (e) { e.textContent = v.version; });
    var ul = document.getElementById('notes'); (v.notes || []).forEach(function (n) { var li = document.createElement('li'); li.textContent = n; ul.appendChild(li); });
    var published = !!v.released && !!base;
    if (published) { link('dl-win', base + '/releases/latest/download/GamingVerse-Setup.exe'); link('dl-apk', base + '/releases/latest/download/GamingVerse.apk'); }
    document.querySelectorAll('[data-status]').forEach(function (e) { e.textContent = published ? 'Released ' + v.released : 'Not published yet'; });
  }).catch(function () { document.querySelectorAll('[data-status]').forEach(function (e) { e.textContent = 'Release info unavailable'; }); });
  if (base) link('issues', base + '/issues');
})();
