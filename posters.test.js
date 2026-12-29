import {test} from 'node:test';
import assert from 'node:assert/strict';
import {movies} from './catalog.js';
import {nextPoster} from './public/posters.js';

test('poster retries stop after distinct same-movie sources',()=>{
  const movie={poster:'a',posterBackups:['b','b','a','c']};
  assert.equal(nextPoster(movie,'a'),'b');
  assert.equal(nextPoster(movie,'b'),'c');
  assert.equal(nextPoster(movie,'c'),null);
  assert.equal(nextPoster(movie,'unknown'),null);
  assert.equal(nextPoster(undefined,'a'),null);
});

test('the live catalog has valid poster sources and preserves Lagaan',()=>{
  for(const movie of movies){
    const sources=[movie.poster,...movie.posterBackups||[]];
    assert.equal(new Set(sources).size,sources.length,movie.id);
    for(const url of sources){
      assert.match(url,/^https:\/\/(?:a\.ltrbxd\.com\/resized\/[\w.,\/?=-]+|www\.loretta-walz\.de\/wp-content\/uploads\/[\w.,\/-]+|m\.media-amazon\.com\/images\/M\/[\w.@-]+\.jpg|image\.tmdb\.org\/t\/p\/w(?:500|780)\/[\w.-]+|images\.metahub\.space\/poster\/medium\/tt\d+\/img)$/,movie.id);
    }
  }
  const lagaan=movies.find(movie=>movie.tmdbId===19666);
  assert.match(lagaan.poster,/yNX9lFRAFeNLNRIXdqZK9gYrYKa/);
  assert.ok(!lagaan.posterBackups?.some(url=>url.includes('tt0282674')));
});
