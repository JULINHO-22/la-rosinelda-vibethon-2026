CREATE TABLE IF NOT EXISTS users (username TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('admin','caja')), digest TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES users(username), expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), vat INTEGER NOT NULL CHECK(vat BETWEEN 0 AND 100));
CREATE TABLE IF NOT EXISTS catalog_revision (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL);
INSERT OR IGNORE INTO catalog_revision VALUES(1,0);
CREATE TABLE IF NOT EXISTS flavors (
 id TEXT PRIMARY KEY, title TEXT NOT NULL COLLATE NOCASE UNIQUE,
 color TEXT NOT NULL CHECK(color IN ('naranja','azul','rosa','amarillo','crema')),
 position INTEGER NOT NULL, active INTEGER NOT NULL CHECK(active IN (0,1))
);
CREATE TABLE IF NOT EXISTS products (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL,
 price INTEGER NOT NULL CHECK(price>0), active INTEGER NOT NULL CHECK(active IN (0,1)),
 image TEXT NOT NULL, clip TEXT, hero TEXT, position INTEGER NOT NULL, public INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS promotions (id INTEGER PRIMARY KEY,title TEXT NOT NULL,description TEXT NOT NULL,product TEXT NOT NULL REFERENCES products(id),active INTEGER NOT NULL CHECK(active IN (0,1)));
CREATE TABLE IF NOT EXISTS promotion_discounts (
 promo INTEGER PRIMARY KEY REFERENCES promotions(id),
 percent INTEGER NOT NULL CHECK(percent BETWEEN 1 AND 99)
);
CREATE TABLE IF NOT EXISTS supplies (id TEXT PRIMARY KEY,title TEXT NOT NULL,unit TEXT NOT NULL,stock INTEGER NOT NULL CHECK(stock>=0),minimum INTEGER NOT NULL CHECK(minimum>=0));
CREATE TABLE IF NOT EXISTS recipes (product TEXT NOT NULL REFERENCES products(id),supply TEXT NOT NULL REFERENCES supplies(id),qty INTEGER NOT NULL CHECK(qty>0),PRIMARY KEY(product,supply));
CREATE TABLE IF NOT EXISTS sales (
 id TEXT PRIMARY KEY, day TEXT NOT NULL, created TEXT NOT NULL, username TEXT NOT NULL REFERENCES users(username),
 customer TEXT NOT NULL, subtotal INTEGER NOT NULL, discount INTEGER NOT NULL, rate INTEGER NOT NULL,
 tax INTEGER NOT NULL, total INTEGER NOT NULL CHECK(total>0)
);
CREATE TABLE IF NOT EXISTS sale_lines (sale TEXT NOT NULL REFERENCES sales(id),product TEXT NOT NULL REFERENCES products(id),title TEXT NOT NULL,qty INTEGER NOT NULL CHECK(qty>0),price INTEGER NOT NULL,PRIMARY KEY(sale,product));
CREATE TABLE IF NOT EXISTS sale_flavors (
 sale TEXT NOT NULL REFERENCES sales(id), flavor TEXT NOT NULL REFERENCES flavors(id),
 qty INTEGER NOT NULL CHECK(qty>0), PRIMARY KEY(sale,flavor)
);
CREATE TABLE IF NOT EXISTS flavor_options (
 flavor TEXT PRIMARY KEY REFERENCES flavors(id),
 category TEXT, image TEXT,
 adjustment INTEGER NOT NULL DEFAULT 0 CHECK(adjustment BETWEEN 0 AND 100000)
);
CREATE TABLE IF NOT EXISTS sale_flavor_details (
 sale TEXT NOT NULL, flavor TEXT NOT NULL, title TEXT NOT NULL,
 adjustment INTEGER NOT NULL CHECK(adjustment BETWEEN 0 AND 100000),
 PRIMARY KEY(sale,flavor),
 FOREIGN KEY(sale,flavor) REFERENCES sale_flavors(sale,flavor)
);
CREATE INDEX IF NOT EXISTS idx_sale_flavors_flavor ON sale_flavors(flavor);
CREATE TABLE IF NOT EXISTS payments (
 id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, sale TEXT UNIQUE REFERENCES sales(id), username TEXT NOT NULL REFERENCES users(username),
 created TEXT NOT NULL, method TEXT NOT NULL, amount INTEGER NOT NULL, cash INTEGER, reference TEXT, status TEXT NOT NULL,
 CHECK((status='approved' AND sale IS NOT NULL) OR (status='rejected' AND sale IS NULL))
);
CREATE TABLE IF NOT EXISTS invoices (number INTEGER PRIMARY KEY, sale TEXT UNIQUE NOT NULL REFERENCES sales(id), reason TEXT, voided TEXT, voided_by TEXT REFERENCES users(username));
CREATE TABLE IF NOT EXISTS invoice_demo (
 sale TEXT PRIMARY KEY REFERENCES invoices(sale),
 issuerRuc TEXT NOT NULL,
 customerDocument TEXT
);
CREATE TABLE IF NOT EXISTS pickups (
 sale TEXT PRIMARY KEY REFERENCES invoices(sale),
 ticketHash TEXT UNIQUE NOT NULL, requestHash TEXT NOT NULL,
 code TEXT NOT NULL CHECK(length(code)=6),
 pickupAt TEXT NOT NULL, lines TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('preparing','ready','collected')),
 readyAt TEXT, collectedAt TEXT, handledBy TEXT REFERENCES users(username)
);
CREATE INDEX IF NOT EXISTS pickups_status ON pickups(status,pickupAt);
CREATE TABLE IF NOT EXISTS movements (
 id INTEGER PRIMARY KEY, supply TEXT NOT NULL REFERENCES supplies(id),qty INTEGER NOT NULL CHECK(qty<>0),kind TEXT NOT NULL,
 sale TEXT REFERENCES sales(id),created TEXT NOT NULL,username TEXT NOT NULL REFERENCES users(username),
 UNIQUE(sale,supply,kind)
);
CREATE TABLE IF NOT EXISTS media (filename TEXT PRIMARY KEY,url TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gallery (product TEXT NOT NULL REFERENCES products(id),filename TEXT NOT NULL,PRIMARY KEY(product,filename));
CREATE INDEX IF NOT EXISTS idx_sales_day ON sales(day);
CREATE INDEX IF NOT EXISTS idx_movements_supply ON movements(supply,id);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS loyalty_events (
 sale TEXT PRIMARY KEY REFERENCES invoices(sale),
 cardHash TEXT NOT NULL,
 redeemed INTEGER NOT NULL CHECK(redeemed IN (0,1))
);
CREATE INDEX IF NOT EXISTS loyalty_card ON loyalty_events(cardHash);
