Check or debug the KG pipeline status for a KADB project.

Argument: $ARGUMENTS (project_key — optional)

Steps:

1. If a project_key is provided, check its pipeline status directly:
   ```bash
   docker exec kadb-redis redis-cli HGETALL "kg:pipeline:$ARGUMENTS"
   ```

2. If no project_key, list all active pipeline keys:
   ```bash
   docker exec kadb-redis redis-cli KEYS "kg:pipeline:*"
   ```
   Then check status for each key found.

3. Query the database for chunk completion status:
   ```bash
   docker exec kadb-backend python3 -c "
   from src.db.session import SessionLocal
   from src.models.content_chunk import ContentChunk
   db = SessionLocal()
   try:
       from sqlalchemy import func
       results = db.query(
           ContentChunk.project_key,
           func.count(ContentChunk.id).label('total'),
           func.sum(func.cast(ContentChunk.kg_extracted, db.bind.dialect.INTEGER if hasattr(db.bind.dialect, 'INTEGER') else __import__('sqlalchemy').Integer)).label('extracted')
       ).group_by(ContentChunk.project_key).all()
       for r in results:
           print(f'{r.project_key}: {r.extracted}/{r.total} extracted')
   finally:
       db.close()
   "
   ```

4. Summarize the pipeline state:
   - `status`: pending / extracting / complete / failed
   - `topics_status`, `communities_status`, `hierarchy_status`
   - How many chunks extracted vs total
   - Whether the finalizer beat task will pick it up on its next 5-minute tick

5. If the pipeline appears stuck:
   - Check Celery worker logs: `docker logs kadb-worker --tail 50`
   - Check for unacked tasks: `docker exec kadb-redis redis-cli LLEN celery`
   - Suggest whether to wait for the finalizer or manually re-enqueue
