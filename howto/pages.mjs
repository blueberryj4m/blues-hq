// The how-to wiki, one entry per page: the words (used by the Discord posts and by the ? pages in the app) and what each number
// in the picture points at (used by shoot.mjs). Point 1 is arrow 1, point 2 is arrow 2 and so on.
//   h heading (posts turn it into small caps) · where: how to get there · pts: numbered points · more: extra dot points
//   pic: the parts of the screen in the picture, top to bottom: { go:[tab, section], prep, from, to, marks:[[number, what, side]] }
// **bold** works in both places. No full stop at the end of a line, and keep it short.
const card = has => `#main section.card:has(${has})`;
const NAV = ['.subnav', 'top', -8], NAVB = ['.subnav', 'bottom', 2];
const sub = go => ({ go, from: NAV, to: NAVB, glue: 1 });

export const pages = al => {
  const DEN = al === 'DEN', day = DEN ? '20261230' : '20261229';
  return [
    // ---------- quick start ----------
    { id: 'login', group: 'start', e: '🔑', h: 'Step 1: get your login', nonav: 1,
      pts: ['Go to the {login} post and tap **Get my login**',
        'The first time, type your in-game name exactly as it shows in Last Asylum. A leader checks it’s really you',
        'The bot then DMs you your username and PIN. Tap **Open Blue’s HQ** and log in, it remembers you after that'],
      more: ['If you lose it or no DM comes, tap **Get my login** again. Only you can see the reply', 'Typing `/login` anywhere in this server does the same thing', 'Keep your PIN to yourself, leaders will never need it'],
      pic: [{ mock: 'discord', from: '#a', to: '#a', marks: [[1, '#get', 'l']] }, { from: '#b', to: '#b', marks: [[2, '#name', 'r']] }, { from: '#c', to: '#c', marks: [[3, '#open', 'l']] }] },
    { id: 'iphone', group: 'start', e: '📲', h: 'Step 2: Home Screen on iPhone', nonav: 1,
      pts: ['Open Blue’s HQ in **Safari** and tap **•••** next to the address', 'Tap **Share** (the square with an arrow). On older iPhones it’s already in the bottom bar', 'Scroll down and tap **Add to Home Screen**', 'Leave **Open as Web App** on, then tap **Add**', 'Open Blue’s HQ from its icon from now on, like any app'],
      more: ['On iPhone, notifications only work from the Home Screen icon'],
      pic: [{ mock: 'iphone', from: '#a', to: '#a', marks: [[1, '#more', 'r'], [2, '#share', 'l']] }, { from: '#b', to: '#b', marks: [[3, '#ahs', 'l']] }, { from: '#c', to: '#c', marks: [[4, '#add', 'r']] }, { from: '#d', to: '#d', marks: [[5, '#icon', 'r']] }] },
    { id: 'android', group: 'start', e: '📲', h: 'Step 2: Home Screen on Android', nonav: 1,
      pts: ['Open Blue’s HQ in **Chrome** and tap **⋮**', 'Tap **Add to Home screen**. Newer phones call it **Install and create shortcut**', 'Tap **Install**', 'Open Blue’s HQ from its icon from now on, like any app'],
      more: ['If Notices shows a card with an **Install** button, that does it all in one tap'],
      pic: [{ mock: 'android', from: '#a', to: '#a', marks: [[1, '#more', 'r'], [2, '#ahs', 'l']] }, { from: '#b', to: '#b', marks: [[3, '#ins', 'r']] }, { from: '#c', to: '#c', marks: [[4, '#icon', 'l']] }] },
    { id: 'pings', group: 'start', e: '🔔', h: 'Step 3: turn on notifications', where: '👤 Me → 🔔 Notifications', tab: 'me',
      pts: ['Tick what you want pings for', 'Tap **Turn on notifications**, then **Allow** when your phone asks', 'Tap **Send a test** to check it works', 'If you change your ticks later, tap **Save**'],
      more: ['**Every event, 10 min before** is off at first, tick it if you want all of them', 'Your caravan day, Cheese Thief and Elixir pings only come for your own turns', 'In both alliances: **One notification for both alliances** stops you getting the same ping twice'],
      pic: [{ phone: { push: false }, go: ['me'], from: [card('[data-push]'), 'top', -10], to: ['[data-push=on]', 'bottom', 12], marks: [[1, '.tg', 'l'], [2, '[data-push=on]', 'r']] },
        { phone: {}, go: ['me'], from: ['.tg label:nth-child(7)', 'top', -4], to: ['[data-push=test]', 'bottom', 6], marks: [[3, '[data-push=test]', 'r', 'under'], [4, '[data-push=save]', 'l']] }] },

    // ---------- the app ----------
    { id: 'topbar', group: 'app', e: '🧭', h: 'The top bar and the tabs',
      pts: ['The treasure chest sends a **BOOTY ALERT** to main chat on Discord. It asks you first, and it can go out once every 10 minutes', '**?** opens this wiki any time', '**🕒 Server** switches every time in the app between server time and your own time', '**12h** or **24h** changes how your own time looks. Server time is always 24h', 'The six tabs are always at the bottom'],
      more: ['In both DEN and PRSM: two buttons next to the chest switch between your alliances'],
      pic: [{ go: ['notices'], from: 0, to: [card('.eyebrow'), 'bottom', 8], marks: [[1, '[data-booty]', 't'], [2, '#help', 'r'], [3, '#tz', 'l', 'under'], [4, '#clk', 'r']] }], navmarks: [[5, '#nav', 'l']] },
    { id: 'notices', group: 'app', e: '📣', h: 'Notices',
      pts: ['News from Blue and the leaders is at the top, urgent ones first', 'Your own card: your next coachman day, your Elixir spot and tips for your squad', '**Starting soon** is everything in the next 3 hours', '**Today’s full plan** opens what to use and what to save for the duel'],
      more: [`Keep scrolling for official game news and server news${DEN ? ', and ROGUE by Booms' : ''}`],
      pic: [{ go: ['notices'], from: ['#main section.note-b', 'top', -8], to: ['#main section.note-b', 'bottom', 0], marks: [[1, '#main section.note-b', 'l']] },
        { from: ['#main section.you', 'top', -6], to: ['#main section.mini', 'bottom', 10], marks: [[2, '#main section.you', 'r'], [3, card('.ev .cd'), 'l'], [4, '#main .mini .btn', 'r']] }] },
    { id: 'my-day', group: 'app', e: '☀️', h: 'Today: my day', where: '☀️ Today → ✅ My day',
      pts: ['The time, the Survival Battle round on now and how long until reset', 'Your checklist for the day. Tap the box when something’s done', 'Tap **ⓘ** for a tip on that line, with an **Ask for help** button that goes to the leaders', 'Your timers, gift codes you haven’t tried and today’s events. Tap one to jump to it'],
      more: ['The list changes with the day, so duel and event jobs show up when they’re on', 'Ticks are saved on your phone and clear at reset', '**Always show tips** at the end of the list opens every tip at once'],
      pic: [sub(['today', 'day']), { prep: p => p.click('[data-tip=arenalike]'), from: [card('.stat, .stats'), 'top', -10], to: ['[data-ck=car1]', 'bottom', 8], marks: [[1, card('.stat, .stats'), 'l'], [2, '[data-ck=quests]', 'l'], [3, '[data-tip=arenalike]', 'r']] },
        { from: ['#main .tpeek', 'top', -8], to: ['#main .gcn.evp', 'bottom', 10], marks: [[4, '#main .tpeek', 'r']] }], after: p => p.click('[data-tip=arenalike]') },
    { id: 'timers', group: 'app', e: '⏱️', h: 'Today: quick timers', where: '☀️ Today → ⏱️ Timers',
      pts: ['Your running timers. **🔔** makes a ping silent, **📅** puts it in your phone’s calendar and **✕** removes it', '**Covert Ops:** tap 2 h or 4 h when you send one, and you get a ping 2 minutes before it ends', '**Survival Battle:** a ping 10 or 5 minutes before the round ends', '**Shield:** tap 8 h or 24 h, and you get a ping 5 minutes before it drops', '**Repeating timers:** tap **Collected** each time and it counts down to the next one'],
      more: ['Pings that come 5 or 10 minutes early also go off again about 2 minutes before the end', 'Repeating ones are Stamina, Tavern, Falcon Quests, Sanctuary rewards, Explorer Camp and Generators'],
      pic: [sub(['today', 'timers']), { from: ['#timers', 'top', -10], to: ['#timers .tmr >> nth=1', 'bottom', 2], marks: [[1, '#timers .tmr .tb', 'r']] }, { from: ['#timers .tquick', 'top', -6], to: ['#timers [data-tshield]', 'bottom', 14], marks: [[2, '[data-tquick="2"]', 'l'], [3, '[data-tsb="5"]', 'r'], [4, '[data-tshield="8"]', 'l']] }, { from: ['#cyc', 'top', -6], to: ['#cyc .tmr.cy >> nth=1', 'bottom', 2], marks: [[5, '[data-cyc=stam]', 'r']] }] },
    { id: 'add-timer', group: 'app', e: '📷', h: 'Today: add your own timer', where: '☀️ Today → ⏱️ Timers',
      pts: ['Pick what it’s for: **Claim**, **Help**, **Plunder**, **Minister** or **Other**', '**Read a screenshot** fills in the time from a picture of the game', 'Or type the time left yourself, like 2:14:05 or 1d 3h', 'Pick when to get the ping, then tap **Add timer**'],
      more: ['It can read Covert Ops from the map or the list, a few at once', '**Minister** reads “Your expected appointment time”, or works it out from the queue at 5 minutes each', 'Screenshots are read on your phone and don’t get sent anywhere. The first one takes a bit longer while it downloads what it needs'],
      pic: [sub(['today', 'timers']), { prep: p => p.click('[data-tmk=help]'), from: ['.tkinds', 'top', -14], to: ['.tform', 'bottom', 12], marks: [[1, '.tkinds', 'l'], [2, '.tform .shot', 'r'], [3, 'label.fl:has(#tfl)', 'l'], [4, '.tform .tping', 'r']] }], after: async p => { await p.click('[data-tmk=help]'); } },
    { id: 'duel', group: 'app', e: '⚔️', h: 'Today: the duel plan', where: '☀️ Today → ⚔️ Duel & SB',
      pts: ['Today’s duel theme and who we’re up against', '**✨** is the double dip: that Survival Battle round scores in the duel too', 'Opens the picture guide for today’s duel day', 'Which speedups to use today, with a **YES**, **NO** or **If needed** on each', 'What to do today for duel points'],
      more: ['**What scores today** lists the points for each thing', '**Save for later** says what to hold on to, and which day it’s for'],
      pic: [sub(['today', 'duel']), { from: ['#main .hero', 'top', -10], to: ['#main .hero .sp >> nth=1', 'bottom', 8], marks: [[1, '#main .hero .theme', 'l'], [2, '#main .hero .chip:has-text("✨")', 'r'], [3, '#main .hero [data-guide]', 'l'], [4, '#main .hero .sp >> nth=1', 'r']] }, { from: ['#main .hero ul.plain', 'top', -44], to: ['#main .hero ul.plain', 'bottom', 8], marks: [[5, '#main .hero ul.plain', 'l']] }] },
    { id: 'rounds', group: 'app', e: '⏳', h: 'Today: Survival Battle and minister', where: '☀️ Today → ⚔️ Duel & SB',
      pts: ['The round on now, and when it’s next on', 'When each of the other rounds starts, so you can time your speedups', 'All six rounds for today. Gold ones are double dips', '**Minister timing:** type how many people are ahead of you and it tells you when to apply', '**Add timer** pings you when it’s time to apply'],
      more: ['Tap **ⓘ** on a round to see what to do in it', '**Prep for tomorrow** at the bottom says what to get ready before reset'],
      pic: [sub(['today', 'duel']), { prep: p => p.locator('details.card:has(#mq) > summary').click(), from: ['.rds', 'top', -64], to: ['.rds .rd >> nth=2', 'bottom', 4], marks: [[1, '.rds .rd.on', 'l'], [2, '.rds .rd >> nth=1', 'r']] }, { from: ['#main .sb', 'top', -46], to: ['#main .sb', 'bottom', 8], marks: [[3, '#main .sb', 'l']] }, { from: ['details.card:has(#mq)', 'top', -4], to: ['[data-tmin] >> nth=0', 'bottom', 10], marks: [[4, '#mq', 'r'], [5, '[data-tmin] >> nth=0', 'r']] }], after: p => p.locator('details.card:has(#mq) > summary').click() },
    { id: 'are-you-in', group: 'app', e: '🙋', h: 'Events: are you in', where: '📅 Events → 📍 Today',
      pts: ['Tap the Cheese Thief you’re coming to, or **Joining offline** if you’ve ticked it in game', '**I’m in** or **Can’t make it** for Undead Siege and Royal City Scramble', 'Crystal Cluster Valley: pick your slot'],
      more: ['Tap it again to undo', 'Cheese Thief picks are for the next one only, the rest clear every Monday', 'This is how leaders know who’s coming, so they can plan'],
      pic: [sub(['events', 'today']), { prep: async p => { await p.click(`[data-pick="ch${day}|c1"]`); await p.waitForTimeout(200); await p.click('[data-pick="siege|in"]'); }, from: ['#signups', 'top', -10], to: ['#signups', 'bottom', 10], marks: [[1, `[data-pick="ch${day}|c1"]`, 'l'], [2, '[data-pick="siege|in"]', 'l'], [3, '#signups .seg >> nth=3', 'r']] }] },
    { id: 'undead', group: 'app', e: '🧟', h: 'Events: Undead Siege and Pandemic', where: '📅 Events → 📍 Today',
      pts: ['Tap this once your squads are on your walls', 'Tap this if you meet the Sanctuary level but need reinforcements, so someone can send you some', 'Pandemic Experience: type the highest level you did', 'Tap **I’ve completed it** when you’re done'],
      more: ['Each card only shows on the days that event is on', 'They also pop up when you open the app, so you can tick them straight away'],
      pic: [sub(['events', 'today']), { from: [card('[data-pick^=walls]'), 'top', -10], to: [card('[data-pick^=reinf]'), 'bottom', 6], marks: [[1, '[data-pick^=walls]', 'l'], [2, '[data-pick^=reinf]', 'r']] }, { ...(DEN ? {} : { phone: { t0: Date.UTC(2026, 11, 24, 16, 20) }, go: ['events', 'today'] }), from: ['#pancard', 'top', -6], to: ['#pancard', 'bottom', 10], marks: [[3, 'label.fl:has([data-panlv])', 'l'], [4, '[data-pandone]', 'r']] }] },
    { id: 'event-list', group: 'app', e: '📅', h: 'Events: today and the week', where: '📅 Events → 📍 Today or 🗓️ Week',
      pts: ['**📘 Guide** opens the guide for that event', '**⏱️** sets a timer, pinging you 10 or 5 minutes before it starts', '**📅** adds it to your phone’s calendar', '**Week** shows this week and next week, day by day', 'The two-week schedule picture is at the bottom of **Week**. Tap and hold to save it'],
      more: ['Days that have passed are faded, and today has an outline'],
      pic: [{ go: ['events', 'today'], from: NAV, to: NAVB, marks: [[4, '[data-sub="events|week"]', 'r']] }, { from: ['.day.today .ev', 'top', -6], to: ['.day.today .ev li >> nth=1', 'bottom', 4], marks: [[1, '.day.today .ev [data-guide] >> nth=0', 'l'], [2, '.day.today [data-evt] >> nth=0', 'r', 'over'], [3, '.day.today [data-ics] >> nth=0', 'r']] }, { go: ['events', 'week'], prep: async p => { await p.locator('#schedpic').scrollIntoViewIfNeeded(); await p.waitForTimeout(700); }, from: ['#schedpic', 'top', -6], to: ['.schedpic', 'top', 300], marks: [[5, '.schedpic', 'l']] }] },
    { id: 'levels', group: 'app', e: '🏆', h: 'Events: levels and ratings', where: '📅 Events → 🏆 Levels',
      pts: ['The level planned, and the might and Sanctuary level you need for it', 'After it’s done, tap **Easy**, **Alright** or **Hard**', 'Undead Siege: how far you got through the 20 waves', 'Add a comment, or upload your battle report'],
      more: ['Older ones are under **Earlier this week**', 'Leaders use these to pick the level next time, so rate every one you join'],
      pic: [sub(['events', 'levels']), { prep: async p => { await p.click('.evold > summary'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelectorAll('.evold details[open]').forEach(d => { d.open = false; })); }, from: ['#evlv', 'top', -10], to: ['#evlv > .evr >> nth=1', 'bottom', 2], marks: [[1, '#evlv > .evr >> nth=1', 'l']] }, { from: ['.evold .evr:has(.evw) .ot', 'top', -8], to: ['.evold .evr:has(.evw)', 'bottom', 2], marks: [[2, '.evold .evr:has(.evw) .evrate', 'r'], [3, '.evold .evr:has(.evw) .evw', 'l'], [4, '.evold .evr:has(.evw) .evc', 'r']] }] },
    { id: 'guides', group: 'app', e: '📘', h: 'Guides',
      pts: ['Guides for what’s **on today**', 'All of them, in groups: Events, Processes, KvK, Development and Squad Development. Tap one to open it', 'The short version in words', 'The picture. Pinch to zoom in, and scroll down when there’s more than one page', '**Back** takes you to where you were'],
      more: ['The same guides are in the guides forum here on Discord', 'Not in English: **🌐** under a guide translates the picture'],
      pic: [{ go: ['guides'], prep: async p => { await p.locator('#gcat-events').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); }, from: ['#gtop', 'top', -8], to: ['#gtop .gtoday [data-guide] >> nth=2', 'bottom', 8], marks: [[1, '#gtop .gtoday [data-guide] >> nth=1', 'l']] }, { from: ['#gcat-events', 'top', -6], to: ['#gcat-events .gcard', 'bottom', 6], marks: [[2, '#gcat-events .gcard >> nth=1', 'r']] },
        { phone: { h: 900 }, go: ['guides'], prep: async p => { await p.click('#gcat-events [data-guide=cheese-trap]'); await p.waitForTimeout(1200); }, from: 0, to: 470, marks: [[5, '.gv .btn, [data-gclose], .gback', 'l'], [3, '.gbody', 'r'], [4, '.gfig', 'l']] }] },
    { id: 'caravan', group: 'app', e: '🐪', h: 'Alliance: caravan', where: '🛡️ Alliance → 🐪 Caravan',
      pts: ['Who’s coachman and who’s guard, this week and next week. Your own name is underlined', `Today’s caravan. The coachman gets picked in game at ${DEN ? '17:00' : '17:45 to 18:00'} server time, so be online if it’s you`, '**Top 10 guard picks** is our strongest main squads'].concat(DEN ? ['**Vanna’s Vault** has more guides and tools for DEN'] : []),
      more: ['Turns go to whoever’s had the fewest', 'If you can’t make your day, tell a leader before it’s picked', 'You get a ping on your day when **Your caravan day** is ticked in notifications'],
      pic: [sub(['alliance', 'caravan']), { from: ['#main section.card:has(table)', 'top', -8], to: ['#main section.card:has(table)', 'bottom', 8], marks: [[1, '#main section.card:has(table) table >> nth=0', 'l', 'top'], [2, '#main section.card:has(table) tr:has(.tag)', 'r'], [3, 'text=Top 10 guard picks', 'l']] }].concat(DEN ? [{ from: [card('a:has-text("Open Vanna")'), 'top', -4], to: [card('a:has-text("Open Vanna")'), 'bottom', 8], marks: [[4, 'a:has-text("Open Vanna")', 'r']] }] : []) },
    { id: 'elixir', group: 'app', e: '🧪', h: 'Alliance: Elixir Scramble', where: '🛡️ Alliance → 🧪 Elixir',
      pts: ['Tap to open the teams, with the server time each one plays', 'Where to go for the first 10 minutes. Your name is highlighted', 'Where to go after 10 minutes'],
      more: ['If you’re not on a spot, stay on your buildings and secure as many as you can', 'Subs are at the bottom of each team', 'You still need to sign up in the game too, sign-ups open every Monday'],
      pic: [sub(['alliance', 'elixir']), { prep: async p => { await p.click('details[data-keep=eli] > summary'); }, from: ['details[data-keep=eli]', 'top', -8], to: ['details[data-keep=eli] .team', 'bottom', 0], marks: [[1, 'details[data-keep=eli] > summary', 'r'], [2, 'details[data-keep=eli] .spot:has(.mine) >> nth=0', 'l'], [3, 'details[data-keep=eli] .spot:has(.mine) >> nth=1', 'r']] }] },
    { id: 'tech', group: 'app', e: '🏛️', h: 'Alliance: tech', where: '🛡️ Alliance → 🏛️ Tech',
      pts: ['What we’re researching next. Donate to the one with the red 👍 in game, every day', 'Every tech and the level it’s on. The gold one is next'],
      more: ['**Plan order** at the bottom shows what comes after', 'Leaders move the 👍 along as each level finishes'],
      pic: [sub(['alliance', 'tech']), { from: [card('.tnext'), 'top', -10], to: ['#main .tnext ~ * >> nth=2', 'bottom', 6], marks: [[1, '.tnext', 'l']] }, { from: ['.tt:has-text("Herb Protection")', 'top', -8], to: ['#main .tt.on', 'bottom', 8], marks: [[2, '#main .tt.on', 'l']] }] },
    { id: 'codes', group: 'app', e: '🎁', h: 'Alliance: gift codes', where: '🛡️ Alliance → 🎁 Codes',
      pts: ['**Copy** the code, then redeem it in game: your profile picture → Settings → Gift Code', 'Tap **Rewards** to see what’s in it', 'If you’ve got the rewards on your screen, send a screenshot so everyone can see what it gives', 'Tap **Worked** or **Didn’t work**, so nobody wastes time on an old code'],
      more: ['Codes are case-sensitive, so copying is easier than typing'],
      pic: [sub(['alliance', 'codes']), { prep: p => p.locator('.gcr summary').first().click(), from: ['#codes', 'top', -10], to: ['#codes .gc >> nth=0', 'bottom', 2], marks: [[1, '.gct >> nth=0', 'l'], [2, '.gcr summary >> nth=0', 'r'], [3, '.gcup >> nth=0', 'l'], [4, '.gcb >> nth=0', 'r']] }] },
    { id: 'me', group: 'app', e: '👤', h: 'Me: your account and squad', where: '👤 Me',
      pts: ['**Battle Builder** plans your squads and battles, with your heroes already filled in', 'Your might, Sanctuary, rank, activity, kills and tech donated', 'Pick which squad is your main one, so your tips match it', 'Your heroes, levels and stars'],
      more: ['It updates after each daily reset, so a hero you just levelled shows up the next day', 'Below that: tips for your squad, your caravan days and your Elixir games', '**Add my caravan days to my calendar** puts them all in your phone'],
      pic: [{ go: ['me'], from: ['.bbc', 'top', -8], to: [card('.kgrid'), 'bottom', 0], marks: [[1, '.bbc', 'l'], [2, '#main .kgrid >> nth=0', 'r']] }, { from: ['.msq', 'top', -76], to: ['#main .heroes', 'bottom', 10], marks: [[3, '.msq', 'l'], [4, '#main .heroes', 'r']] }] },
    { id: 'mailbox', group: 'app', e: '📮', h: 'Me: mailbox', where: '👤 Me → 📮 Mailbox',
      pts: ['Pick what it’s about', '**Safe House** is private, for a problem with another player. Leaders only see the topic, never your message', 'If it’s about a leader, tick this and only Blue sees it', 'Replies come back here, under **What you’ve sent**'],
      more: ['**Idea or feedback:** what you’d like added or changed', '**Ask for help:** goes to your alliance’s leaders', '**Send in a guide:** share one you’ve made', '**Rank or leadership:** ask about moving up or helping out'],
      pic: [{ go: ['me'], prep: p => p.click('[data-mbk=safehouse]'), from: ['#mailbox', 'top', -8], to: ['#mailbox', 'bottom', 8], marks: [[1, '#mailbox .seg', 'l'], [2, '[data-mbk=safehouse]', 'r'], [3, '#mbf label:has(input[type=checkbox])', 'l'], [4, '#mailbox .mbi', 'r']] }], after: p => p.click('[data-mbk=idea]') },
    { id: 'alarms', group: 'app', e: '⏰', h: 'Me: alarms on silent (iPhone)', where: '👤 Me → ⏰ Alarms on silent',
      pts: ['Pings stay quiet when your phone’s on silent, alarms don’t. Tap **Get the shortcut**, then **Add Shortcut**', 'Tick **Show ⏰ alarm buttons**', 'Now every timer and event has a **⏰**. One tap puts an alarm in your Clock app'],
      more: ['It works for anything in the next 24 hours', 'Clear old alarms out of the Clock app now and then'],
      pic: [{ go: ['me'], prep: async p => { await p.check('[data-alarmon]'); }, from: ['#alarms', 'top', -8], to: ['#alarms .alo', 'bottom', 8], marks: [[1, '#alarms .alo .btn', 'l'], [2, '#alarms label:has([data-alarmon])', 'r']] }, { go: ['today', 'timers'], from: ['#timers', 'top', -6], to: ['#timers .tmr >> nth=0', 'bottom', 2], marks: [[3, '#timers .tmr .tb > :nth-child(2)', 'r', 'under']] }], after: async p => { await go2(p); await p.uncheck('[data-alarmon]'); } },
    { id: 'account', group: 'app', e: '🙂', h: 'Me: language, picture, PIN and time off', where: '👤 Me → 🙂 Your account',
      pts: ['Change the app’s language', 'If yours isn’t there, tap **Ask for it** and Blue gets a message', 'Pick your picture', 'Change your username or PIN to something you’ll remember', '**My time off:** add the days you’re away, so leaders know you’re not inactive'],
      more: ['PINs are 6 to 12 numbers', 'Forgot your PIN: ask Blue or the Recruiter for a new one', 'Only leaders can see your time off'],
      pic: [{ go: ['me'], from: [card('.langs'), 'top', -8], to: [card('.langs'), 'bottom', 0], marks: [[1, '.langs', 'l'], [2, '[data-laopen]', 'r'], [3, '.avs', 'l'], [4, 'summary:has-text("Change your username")', 'r']] }, { from: ['#away', 'top', -6], to: ['#away', 'bottom', 8], marks: [[5, '[data-awopen]', 'l']] }] },
    // ---------- when something's off ----------
    { id: 'fixes', group: 'fix', e: '🛠️', h: 'If something isn’t working',
      more: ['**No pings on iPhone:** open the app from its Home Screen icon, not Safari, then turn notifications on in 👤 Me', '**No pings on Android:** check notifications are allowed for Chrome and Blue’s HQ in your phone’s settings', '**Still nothing:** tap **Turn off**, then **Turn on notifications** again and **Send a test**', '**It looks old:** close the app all the way and open it again, it updates itself', '**Your stats look old:** they update after each daily reset', '**Wrong time:** tap **🕒** at the top to switch between server time and your own', '**New phone:** log in, turn notifications on again and you’re set. Your timers come with you, only ticks and repeating timers stay on the old one', '**Anything else:** 👤 Me → 📮 Mailbox → **Ask for help**'] },
  ];
};
const go2 = async p => { await p.click('#nav [data-tab="me"]'); await p.waitForTimeout(300); };
export const GROUPS = { start: 'Quick start', app: 'Around the app', fix: 'Fixes' };

// small caps for headings, the way the alliances' Discords write them (q is ǫ, x stays x)
const SC = Object.fromEntries([...'abcdefghijklmnopqrstuvwyz'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡʏᴢ'][i]]));
export const smallCaps = t => [...t.toLowerCase()].map(c => SC[c] || c).join('');
export const TITLE = smallCaps('How to use Blue’s HQ');
