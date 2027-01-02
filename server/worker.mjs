// The site's only server code: it answers /api/. Cloudflare serves the files in public/ without it.
import { DurableObject } from 'cloudflare:workers';
import games from '../games.json';
import { Ratings } from './ratings.mjs';

export default {
  fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.RATINGS.getByName('site').fetch(request); // one database for the whole site
  },
};

export class SiteRatings extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ratings = new Ratings({ sql: ctx.storage.sql, games: games.map((g) => g.id), password: env.OWNER_PASSWORD });
  }

  fetch(request) {
    return this.ratings.handle(request, request.headers.get('CF-Connecting-IP') ?? '');
  }
}
