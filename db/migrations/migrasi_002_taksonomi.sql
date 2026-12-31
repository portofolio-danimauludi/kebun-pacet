ALTER TABLE tumbuhan ADD COLUMN kerajaan TEXT;
ALTER TABLE tumbuhan ADD COLUMN divisi TEXT;
ALTER TABLE tumbuhan ADD COLUMN kelas TEXT;
ALTER TABLE tumbuhan ADD COLUMN ordo TEXT;
ALTER TABLE tumbuhan ADD COLUMN genus TEXT;
ALTER TABLE tumbuhan ADD COLUMN spesies TEXT;

UPDATE tumbuhan
SET genus = CASE
      WHEN genus IS NULL OR trim(genus) = '' THEN
        CASE
          WHEN instr(trim(nama_latin), ' ') > 0
            THEN substr(trim(nama_latin), 1, instr(trim(nama_latin), ' ') - 1)
          ELSE trim(nama_latin)
        END
      ELSE genus
    END,
    spesies = CASE
      WHEN spesies IS NULL OR trim(spesies) = '' THEN
        CASE
          WHEN instr(trim(nama_latin), ' ') > 0 THEN
            CASE
              WHEN instr(trim(substr(trim(nama_latin), instr(trim(nama_latin), ' ') + 1)), ' ') > 0
                THEN substr(
                  trim(substr(trim(nama_latin), instr(trim(nama_latin), ' ') + 1)),
                  1,
                  instr(trim(substr(trim(nama_latin), instr(trim(nama_latin), ' ') + 1)), ' ') - 1
                )
              ELSE trim(substr(trim(nama_latin), instr(trim(nama_latin), ' ') + 1))
            END
          ELSE NULL
        END
      ELSE spesies
    END;
