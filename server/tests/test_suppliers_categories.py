def test_supplier_crud(client):
    r = client.post("/api/suppliers", json={"name": "Acme", "email": "a@acme.example", "phone": "+91 99999 00000"})
    assert r.status_code == 201, r.text
    sid = r.json()["id"]

    r = client.put(f"/api/suppliers/{sid}", json={"contact_name": "Jo", "email": ""})
    assert r.status_code == 200
    assert r.json()["contact_name"] == "Jo"
    assert r.json()["email"] is None

    listing = client.get("/api/suppliers", params={"q": "acm"}).json()
    assert listing["total"] == 1

    assert client.delete(f"/api/suppliers/{sid}").status_code == 204
    assert client.get(f"/api/suppliers/{sid}").status_code == 404


def test_supplier_validation(client):
    r = client.post("/api/suppliers", json={"name": "Bad", "email": "not-an-email", "phone": "abc"})
    assert r.status_code == 422
    fields = {d["field"] for d in r.json()["error"]["details"]}
    assert {"email", "phone"} <= fields


def test_supplier_duplicate_name(client, make_supplier):
    make_supplier(name="Same")
    assert client.post("/api/suppliers", json={"name": "same"}).status_code == 409


def test_supplier_in_use_cannot_be_deleted(client, make_supplier, make_product):
    s = make_supplier()
    make_product(supplier_id=s["id"])
    r = client.delete(f"/api/suppliers/{s['id']}")
    assert r.status_code == 409


def test_category_crud_and_in_use(client, make_product):
    r = client.post("/api/categories", json={"name": "Tools"})
    assert r.status_code == 201
    cid = r.json()["id"]
    assert client.post("/api/categories", json={"name": "tools"}).status_code == 409

    make_product(category_id=cid)
    cats = client.get("/api/categories").json()
    assert cats[0]["product_count"] == 1

    assert client.delete(f"/api/categories/{cid}").status_code == 409
    assert client.put(f"/api/categories/{cid}", json={"name": "Hand Tools"}).json()["name"] == "Hand Tools"
