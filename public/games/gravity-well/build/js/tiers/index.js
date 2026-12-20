import { Dust } from "./dust.js";
import { Asteroid } from "./asteroid.js";
import { Planet } from "./planet.js";
import { Star } from "./star.js";
import { BlackHole } from "./blackhole.js";
import { Supermassive } from "./supermassive.js";

const CLASSES = [Dust, Asteroid, Planet, Star, BlackHole, Supermassive];
export const createTier = (index, rig) => new CLASSES[index - 1](index, rig);
