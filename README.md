# All the rest

Sammel-Hub für kleinere Projekte. **Eine** GitHub-Pages-Seite statt einem eigenen Repo und einer eigenen Unterseite pro Projekt.

Live (sobald Pages aktiv ist): https://bunwichtig.github.io/alltherest/

## Aufbau

```
index.html          Startseite: Projektliste + Anzeige per #/slug
projects.json       Registry aller Projekte
projects/<slug>/    ein Ordner pro Projekt (eigenständige index.html)
_template/          Vorlage für neue Projekte
shared/base.css     gemeinsame Grundstile (optional)
```

## Neues Projekt anlegen

1. `_template/` nach `projects/<slug>/` kopieren
2. Eintrag in `projects.json` ergänzen:
   ```json
   { "slug": "mein-tool", "title": "Mein Tool", "description": "…", "category": "Werkzeuge", "status": "in Arbeit", "hidden": false }
   ```
3. Committen. Fertig: erreichbar unter `#/mein-tool`, direkt auch unter `projects/mein-tool/`.

`hidden: true` blendet ein Projekt in der Liste aus, es bleibt per Link erreichbar.
