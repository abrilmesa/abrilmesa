// Server-only GitHub issue access for Week 3 Exercise 4. Credentials live only in Vercel env:
// GITHUB_TOKEN (fine-grained, this repository only, Issues: Read and write), GITHUB_REPO (owner/name), LAB_ACCESS_KEY (lab phrase).
import {timingSafeEqual} from 'node:crypto';
if (typeof window !== 'undefined') throw new Error('Server only.');

const API = 'https://api.github.com';
const tokenPattern = /^github_pat_[A-Za-z0-9_]{40,255}$/, repoPattern = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

export function createGitHubService({env = process.env, fetchImpl = fetch} = {}) {
  const clean = v => typeof v === 'string' ? v.trim() : v;
  const token = clean(env.GITHUB_TOKEN), repo = clean(env.GITHUB_REPO), phrase = env.LAB_ACCESS_KEY;
  const configured = () => tokenPattern.test(token || '') && repoPattern.test(repo || '') &&
    typeof phrase === 'string' && phrase.length >= 32 && phrase.length <= 256;
  const missing = () => ['GITHUB_TOKEN', 'GITHUB_REPO', 'LAB_ACCESS_KEY'].filter(k => !env[k]);
  const status = () => ({
    state: configured() ? 'configured' : 'not_configured', configured: configured(), missing: missing(), repository: repoPattern.test(repo || '') ? repo : null,
    message: configured() ? `Server settings are present for ${repo}. Enter your lab access phrase to inspect the repository. No issue is created.`
      : `Missing or invalid server settings: ${missing().length ? missing().join(', ') : 'GITHUB_TOKEN must be a fine-grained token (github_pat_…), GITHUB_REPO owner/name, LAB_ACCESS_KEY ≥ 32 chars'}.`
  });
  const authorized = header => {
    const supplied = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
    return Buffer.byteLength(supplied) === Buffer.byteLength(phrase) && timingSafeEqual(Buffer.from(supplied), Buffer.from(phrase));
  };
  const call = async (path, {method = 'GET', body} = {}) => {
    const r = await fetchImpl(`${API}${path}`, {method, redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: {Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'fashion-returns-lab',
        ...(body ? {'Content-Type': 'application/json'} : {})}, body: body ? JSON.stringify(body) : undefined});
    if (!r.ok) throw Object.assign(Error('GitHub rejected the request'), {providerStatus: r.status});
    return {json: await r.json(), headers: r.headers};
  };
  const guard = auth => !configured() ? {status: 503, body: status()} :
    !authorized(auth) ? {status: 401, body: {state: 'unauthorized', message: 'Enter the correct lab access phrase. No GitHub request was made.'}} : null;
  const destination = async () => {
    const {json: r, headers} = await call(`/repos/${repo}`);
    return {repository: r.full_name, url: r.html_url, private: r.private, archived: r.archived, hasIssues: r.has_issues, openIssues: r.open_issues_count,
      tokenExpires: headers.get('github-authentication-token-expiration') || 'not reported'};
  };
  const issueView = i => ({number: i.number, url: i.html_url, title: i.title, body: i.body, state: i.state, createdAt: i.created_at, assignees: (i.assignees || []).length, labels: (i.labels || []).map(l => l.name)});

  return {
    status,
    async inspect(auth) {
      const g = guard(auth); if (g) return g;
      try {
        const dest = await destination();
        if (!dest.hasIssues || dest.archived) return {status: 409, body: {state: 'issues_unavailable', destination: dest, issueCreated: false, message: 'Issues are disabled or the repository is archived. No issue was created.'}};
        const {headers} = await call(`/repos/${repo}/issues?state=all&per_page=1`);
        return {status: 200, body: {state: 'connection_verified', destination: dest, issuesReadPermission: headers.get('x-accepted-github-permissions') || 'issues=read', checkedAt: new Date().toISOString(), issueCreated: false,
          message: 'GitHub accepted read-only requests for the repository and its issues. No issue was created.'}};
      } catch (e) {
        return {status: 502, body: {state: 'provider_rejected', providerHttpStatus: e.providerStatus || null, issueCreated: false,
          message: 'GitHub did not accept the read-only check. Check that the token is fine-grained, not expired, limited to this repository, and has Issues access. No issue was created.'}};
      }
    },
    async create(body, auth) {
      const g = guard(auth); if (g) return g;
      const keys = ['operation', 'expected_repo', 'request_id', 'title', 'body'];
      if (!body || Object.keys(body).sort().join() !== [...keys].sort().join() || body.operation !== 'create_issue' || body.expected_repo !== repo ||
        !/^fr-issue-[a-f0-9-]{36}$/.test(body.request_id || '') || typeof body.title !== 'string' || typeof body.body !== 'string' ||
        !body.title.trim() || body.title.length > 200 || /[\r\n]/.test(body.title) || !body.body.trim() || body.body.length > 12000)
        return {status: 400, body: {state: 'rejected', issueCreated: false, message: 'Invalid issue request or repository changed. No issue was created.'}};
      try {
        const dest = await destination();
        if (!dest.hasIssues || dest.archived) return {status: 409, body: {state: 'issues_unavailable', issueCreated: false, message: 'Issues are disabled or the repository is archived. No issue was created.'}};
        const marker = `<!-- request:${body.request_id} -->`;
        const text = `${body.body.trim()}\n\n---\n_Opened from the Fashion Returns dashboard. Request marker:_ \`${body.request_id}\`\n${marker}`;
        // Idempotency: return an existing issue with this request marker instead of opening a duplicate.
        const {json: recent} = await call(`/repos/${repo}/issues?state=all&per_page=100&sort=created&direction=desc`);
        const existing = recent.find(i => !i.pull_request && (i.body || '').includes(marker));
        if (existing) return {status: 200, body: {state: 'already_created', issueCreated: false, issue: issueView(existing), destination: dest, requestId: body.request_id,
          message: 'An issue with this request marker already exists. Returned it instead of opening a duplicate.'}};
        const {json: issue} = await call(`/repos/${repo}/issues`, {method: 'POST', body: {title: body.title.trim(), body: text}});
        return {status: 201, body: {state: 'issue_created', issueCreated: true, issue: issueView(issue), destination: dest, requestId: body.request_id,
          message: 'GitHub created the issue. Open it to compare with the approved content. Creation does not prove triage, assignment or a fix.'}};
      } catch (e) {
        return {status: 502, body: {state: 'provider_rejected', providerHttpStatus: e.providerStatus || null, issueCreated: false, message: 'GitHub did not create the issue. Check the repository before retrying to avoid duplicates.'}};
      }
    }
  };
}
