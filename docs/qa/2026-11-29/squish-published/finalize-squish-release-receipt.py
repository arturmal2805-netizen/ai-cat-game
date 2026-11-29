from pathlib import Path
import subprocess,json,hashlib,re
release='2828973a15de1c17dbcfb4376a822038a51b345b';run='46238432684';root=Path('/workspace/chichi-squish-v16');out=Path('/workspace/qa/squish-release-2828973a')
def gh(*args):return subprocess.check_output(['gh',*args],cwd=root,text=True)
workflow=json.loads(gh('run','view',run,'--json','databaseId,headSha,status,conclusion,url,event,jobs,createdAt,updatedAt'))
(out/'workflow-result.json').write_text(json.dumps(workflow,indent=2)+'\n')
assert workflow['headSha']==release and workflow['status']=='completed' and workflow['conclusion']=='success'
required=['test-shards (1)','test-shards (2)','test-shards (3)','test','deploy','pages'];jobs={j['name']:j for j in workflow['jobs']}
assert all(jobs[n]['conclusion']=='success' for n in required)
deploy=jobs['deploy'];verification=[s for s in deploy['steps'] if s['name']=='Verify release, shared saves and optional real AI'];assert len(verification)==1 and verification[0]['conclusion']=='success'
# The managed network allows GitHub API metadata but blocks the separate raw
# Actions log host. Do not invent unseen log lines or route around the policy.
excerpts=[]
counts={'availability':'Raw Actions log download is blocked by this Cloud outbound policy. No test-count totals invented; all three actual suite-step success records are preserved in workflow-result.json.'}
(out/'actual-server-verification.txt').write_text('Actual main GitHub Actions API reports Verify release, shared saves and optional real AI = success for commit '+release+'. Exact validation source is archived alongside this receipt. It requires matching full Worker status/body/header release, protocol, configured AI binding and cloudSave, then isolated cloud save/purchase/read-back/retry assertions. Raw HTTP response and raw Actions log lines were not locally available and are not fabricated.\n')
live=json.loads((out/'live-receipt.json').read_text());assert live['pagesPassed']
receipt={'release':release,'source':'462b33b2f6af46d804ae879b4dfa05dbacb83eb5','publicTree':'4021f79556d501db0669803b73a5bc19e9d0dd0b','workflow':{'id':run,'url':workflow['url'],'conclusion':workflow['conclusion'],'requiredJobs':{n:jobs[n]['conclusion'] for n in required},'testCounts':counts},'actualPagesBytes':live['pages'],'worker':{'verification':'Actual remote Worker HTTP status, full release/header/protocol/configured/cloudSave, isolated shared-purchase/read-back/retry verification by the normal GitHub Actions runner. Exact validation source is scripts/connect-ai.mjs and scripts/release-check.mjs at this immutable release.','release':release,'verificationStep':'success','actualLogExcerpts':excerpts,'logAvailability':'Managed Cloud policy blocks the separate raw Actions log host; no unseen log lines claimed. Actual allowed GitHub API step metadata and exact execution source retained.','localRequest':live['worker'],'localRequestCaveat':'Cloud environment blocks this Worker host; local CONNECT403 is retained and never treated as a successful local GET. Independent GitHub runner verification above passed.'},'passed':True,'limits':'Functional interactive baseline; native software desktop/phone tests do not establish physical-device FPS, perfect reference resemblance or complete fluid/adhesive/COM acceptance.'}
(out/'published-verification.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({'release':release,'workflow':run,'passed':True,'testCounts':counts,'pages':{k:v['match'] for k,v in live['pages'].items()},'workerRemoteVerification':'PASS','workerLocalGet':'blocked by Cloud policy, retained'},indent=2))
