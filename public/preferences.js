export function preferenceChanges(previous, filters, genres) {
  if (!previous || !filters) return [];
  const current = {...filters, genres};
  const changes = [];
  for (const key of ['languages','cinemas','genres']) {
    const before = previous[key] || [], after = current[key] || [];
    for (const value of after) if (!before.includes(value)) changes.push({key,value,kind:'added'});
    for (const value of before) if (!after.includes(value)) changes.push({key,value,kind:'removed'});
  }
  const from = previous.languageMode || 'required', value = filters.languageMode || 'required';
  if (from !== value) changes.push({key:'languageMode',from,value,kind:'changed'});
  return changes;
}

export function highlightOverlap(form, partnerFilters, partnerGenres) {
  const partner = { ...partnerFilters, genres: partnerGenres };
  let count = 0;
  // Read checked directly because confirmed players have disabled inputs.
  for (const input of form.querySelectorAll('input[type="checkbox"]')) {
    const theirs = !!partner[input.name]?.includes(input.value);
    const shared = input.checked && theirs;
    input.parentElement.classList.toggle('partner-choice', !input.checked && theirs);
    input.parentElement.classList.toggle('shared-choice', shared);
    if (shared) count++;
  }
  const status = form.querySelector('.shared-count');
  const text = count ? `${count} shared ${count === 1 ? 'choice' : 'choices'}` : '';
  if (status.textContent !== text) status.textContent = text;
}

export function fits(movie, f) {
  return !f || ((f.languageMode === 'preferred' || !f.languages.length || f.languages.includes(movie.language))
    && (!f.cinemas.length || f.cinemas.includes(movie.cinema)));
}

export function suggestions(movies, own, partner, languages) {
  const pool = movies.filter(m => fits(m, partner));
  const audio = [], industries = [];
  if (own.languageMode !== 'preferred' && own.languages.length) {
    for (const code of new Set(pool.map(m => m.language))) {
      if (languages[code] && !own.languages.includes(code))
        audio.push({patch:{languages:[...own.languages,code]}, label:'Add '+languages[code]});
    }
    audio.push({patch:{languageMode:'preferred'}, label:'Make languages preferred', broad:1});
  }
  if (own.cinemas.length) {
    for (const name of new Set(pool.map(m => m.cinema))) {
      if (name && !own.cinemas.includes(name))
        industries.push({patch:{cinemas:[...own.cinemas,name]}, label:'Add '+name});
    }
    industries.push({patch:{cinemas:[]}, label:'Allow any industry', broad:1});
  }
  function evaluate(options) {
    return options.map(option => {
      const choices = {...own,...option.patch};
      const count = pool.reduce((n,m) => n + Number(fits(m,choices)),0);
      return {...option,count};
    }).filter(o => o.count >= 12).sort((a,b) => (a.broad||0)-(b.broad||0) || b.count-a.count).slice(0,3);
  }
  const single = evaluate([...audio,...industries]);
  if (single.length) return single;
  return evaluate(audio.flatMap(a => industries.map(b => ({
    patch:{...a.patch,...b.patch}, label:a.label+' + '+b.label, broad:(a.broad||0)+(b.broad||0)
  }))));
}
