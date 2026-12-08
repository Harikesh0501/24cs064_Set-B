const NodeCache = require('node-cache');

const DOCTORS_CACHE_KEY = 'doctors:all';
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

module.exports = { cache, DOCTORS_CACHE_KEY };
