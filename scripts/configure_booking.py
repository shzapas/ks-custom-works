"""Install one encrypted preview-only binding after verifying the destination."""
import json
import os
import re
import sys
import urllib.request

token = os.environ['BOT_TOKEN'].strip()
chat = os.environ['CHAT_ID'].strip()
if not re.fullmatch(r'-[0-9]+', chat) or not re.fullmatch(r'[0-9]+:[\w-]+',token):
    sys.exit('Missing or invalid booking secrets')


def call(url, payload, method='POST', headers=None):
    request = urllib.request.Request(url, data=json.dumps(payload).encode(),
        headers={'Content-Type':'application/json', **(headers or {})}, method=method)
    try:
        with urllib.request.urlopen(request,timeout=20) as response:
            return json.load(response)
    except Exception as exc:
        sys.exit('Booking configuration failed: HTTP ' + str(getattr(exc,'code','unavailable')))


base = 'https://api.telegram.org/bot' + token
bot = call(base + '/getMe', {})['result']
group = call(base + '/getChat', {'chat_id':chat})['result']
if (bot['username'].lower() != 'ks_custom_works_leads_bot' or
        group['title'] != 'KS Custom Works | Заявки' or str(group['id']) != chat or
        group['type'] not in ('group','supergroup')):
    sys.exit('Unexpected Telegram destination')
print('Verified bot and group')
url = ('https://api.cloudflare.com/client/v4/accounts/' + os.environ['CLOUDFLARE_ACCOUNT_ID']
       + '/pages/projects/ks-custom-works-cinema')
binding = {'type':'secret_text','value':json.dumps(dict(token=token,chat=chat))}
response = call(url, {'deployment_configs':{'preview':{'env_vars':{'KS_BOOKING':binding}}}},
                'PATCH', {'Authorization':'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN']})
if not response.get('success'):
    sys.exit('Failed to install preview secret')
