---
tags: [skill-creator]
max_turns: 40
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

add a team members section to the settings page: a heading with how many members there are (like "3 members"), a row per member with name, email, a role badge (owner/admin/member) and a remove button (not for the owner), and an invite form with an email field, a role dropdown and an invite button. the app is translated into german already (app.js has the i18n helper), add the german strings too

Input files: settings.html, app.js, team.js, locales/en.json, locales/de.json
