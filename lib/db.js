const { neon } = require("@neondatabase/serverless");

function getSql() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("Missing DATABASE_URL. Add your Neon connection string to .env.");
  }

  return neon(databaseUrl);
}

async function initDb() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS playlists (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS playlist_tracks (
      id BIGSERIAL PRIMARY KEY,
      playlist_id BIGINT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      album TEXT NOT NULL,
      archive_identifier TEXT NOT NULL,
      archive_title TEXT,
      archive_creator TEXT,
      archive_collection TEXT,
      artwork_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS playlist_tracks_playlist_position_idx
    ON playlist_tracks (playlist_id, position)
  `;
}

async function listPlaylists() {
  const sql = getSql();
  return sql`
    SELECT
      p.id,
      p.name,
      p.created_at,
      COUNT(pt.id)::INTEGER AS track_count
    FROM playlists p
    LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
    GROUP BY p.id
    ORDER BY p.created_at DESC
  `;
}

async function getPlaylist(id) {
  const sql = getSql();
  const playlists = await sql`
    SELECT id, name, created_at
    FROM playlists
    WHERE id = ${id}
    LIMIT 1
  `;

  if (!playlists.length) {
    return null;
  }

  const tracks = await sql`
    SELECT
      position,
      title,
      artist,
      album,
      archive_identifier,
      archive_title,
      archive_creator,
      archive_collection,
      artwork_url
    FROM playlist_tracks
    WHERE playlist_id = ${id}
    ORDER BY position ASC
  `;

  return {
    ...playlists[0],
    tracks
  };
}

async function createPlaylist(name, tracks) {
  const sql = getSql();
  const cleanedName = String(name || "").trim();

  if (!cleanedName) {
    throw new Error("Playlist name is required.");
  }

  if (!Array.isArray(tracks) || tracks.length === 0) {
    throw new Error("At least one archive-backed track is required.");
  }

  const inserted = await sql`
    INSERT INTO playlists (name)
    VALUES (${cleanedName})
    RETURNING id, name, created_at
  `;
  const playlist = inserted[0];

  for (let index = 0; index < tracks.length; index += 1) {
    const track = tracks[index];

    await sql`
      INSERT INTO playlist_tracks (
        playlist_id,
        position,
        title,
        artist,
        album,
        archive_identifier,
        archive_title,
        archive_creator,
        archive_collection,
        artwork_url
      )
      VALUES (
        ${playlist.id},
        ${index},
        ${track.title},
        ${track.artist},
        ${track.album},
        ${track.archiveIdentifier},
        ${track.archiveTitle || null},
        ${track.archiveCreator || null},
        ${track.archiveCollection || null},
        ${track.artworkUrl || null}
      )
    `;
  }

  return getPlaylist(playlist.id);
}

module.exports = {
  initDb,
  listPlaylists,
  getPlaylist,
  createPlaylist
};
