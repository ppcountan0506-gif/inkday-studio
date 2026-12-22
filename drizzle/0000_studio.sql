CREATE TABLE studio (uid TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, changed INTEGER NOT NULL, PRIMARY KEY(uid,id));
--> statement-breakpoint
CREATE TABLE locks (uid TEXT NOT NULL, id TEXT NOT NULL, token TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(uid,id));
