"""Optional synthetic Chromium smoke test. Run against a locally built Next app."""
import json
import os

from playwright.sync_api import sync_playwright

base = os.environ.get("BSS_QA_ORIGIN", "http://127.0.0.1:3194")
exe = os.environ.get("BSS_QA_CHROMIUM")
summary_uuid = "b382e8d0-a6ee-4ed8-8688-0ee19350e8b3"
material = {"id": 8, "title": "Синтетический материал", "course": 1, "subject": "Математика",
            "fileUrl": "https://outside.example/irrelevant"}
summary = {"id": 9, "uuid": summary_uuid, "title": "Синтетический конспект", "course": 2, "subject": "ОченьДлинноеНазваниеПредмета" * 10}

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=exe)
    page = browser.new_page(viewport={"width": 320, "height": 640}, is_mobile=True, has_touch=True)
    page.set_default_timeout(7000)
    state = {"materials": [material], "summaries": [summary]}
    external = []
    errors = []

    def fixture(route):
        path = route.request.url
        key = "materials" if "/api/materials?" in path else "summaries" if "/api/summaries/sync" in path else None
        if not path.startswith(base + "/"):
            external.append(path)
            route.abort()
        elif key:
            assert route.request.method == "GET"
            data = state[key]
            route.fulfill(status=503 if data is None else 200, content_type="application/json", body=json.dumps(data))
        else:
            route.continue_()

    page.route("**/*", fixture)
    page.on("pageerror", lambda error: errors.append(str(error)))
    response = page.goto(base + "/telegram")
    assert response.status == 200 and response.headers["x-frame-options"] == "DENY"
    page.get_by_text("Результаты: 2", exact=True).wait_for()
    assert page.evaluate("document.documentElement.scrollWidth") == 320
    assert page.get_by_role("navigation", name="Основная навигация").count() == 0
    assert page.get_by_role("navigation", name="Документы сервиса").count() == 1
    assert page.locator("footer").count() == 0
    assert page.get_by_role("link", name="Ирмис", exact=True).get_attribute("href") == "/summaries"
    assert page.get_by_role("link", name="Синтетический материал", exact=False).get_attribute("href") == "/material/8"
    assert page.get_by_role("link", name="Синтетический конспект", exact=False).get_attribute("href") == "/summary/" + summary_uuid
    search = page.get_by_role("searchbox")
    search.focus()
    page.keyboard.type("no match")
    page.get_by_text("Ничего не найдено.", exact=True).wait_for()
    page.get_by_role("button", name="Сбросить фильтры").click()
    page.get_by_label("Курс", exact=True).select_option("2")
    page.get_by_text("Результаты: 1", exact=True).wait_for()
    page.get_by_label("Предмет", exact=True).select_option(label="Математика")
    page.get_by_text("Ничего не найдено.", exact=True).wait_for()

    state["summaries"] = None
    page.reload()
    page.get_by_text("Часть каталога не загрузилась.", exact=True).wait_for()
    page.get_by_text("Синтетический материал", exact=True).wait_for()
    state["materials"] = None
    page.get_by_role("button", name="Повторить").click()
    page.get_by_text("Каталог не загрузился.", exact=True).wait_for()
    state["materials"], state["summaries"] = [], []
    page.get_by_role("button", name="Повторить").click()
    page.get_by_text("Материалов пока нет.", exact=True).wait_for()
    assert not errors, errors
    assert not external, external

    page.goto(base + "/")
    page.get_by_role("button", name="Открыть меню").wait_for()
    browser.close()

print("Telegram catalog: 320px, compact shell, links, keyboard, filters, partial/full failures, retry and site shell OK")
