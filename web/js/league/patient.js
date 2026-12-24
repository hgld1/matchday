// Keeps a dropped connection from leaving anyone stuck. Phones cut a page's connection when it's put away, and Firebase can take
// minutes to notice, so a request that gets no answer in time has the connection remade and one more chance.
// No Firebase or page dependencies, so the tests can use it. mend() remakes the connection; first and second are waits in ms.
export function patient(mend, first = 8000, second = 12000) {
  let mending = null, mendedAt = 0;
  const within = (p, ms) => {
    let t;
    return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(Error('No answer'), { code: 'slow' })), ms); })]).finally(() => clearTimeout(t));
  };
  const fix = () => mending ??= within(Promise.resolve().then(mend), 3000).catch(e => console.error(e)).finally(() => { mending = null; mendedAt = Date.now(); });
  const again = async (e, retry, sentAt) => {
    if (!['slow', 'unavailable'].includes(e.code)) throw e;
    if (mending || mendedAt < sentAt) await fix(); // once for all the requests that stalled together, so they don't cut each other off
    return within(retry(), second);
  };
  return {
    fix,
    // ask() sends a request that changes nothing, so it can be sent twice.
    read: ask => { const at = Date.now(); return within(ask(), first).catch(e => again(e, ask, at)); },
    // A change already sent is kept and resent by Firebase itself once it's back in touch, so it's only waited for.
    write: sent => { const at = Date.now(); return within(sent, first).catch(e => again(e, () => sent, at)); },
  };
}
