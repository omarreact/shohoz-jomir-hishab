-- Read-only CMS projection; never chooses a run automatically.
-- A consumer must pin a reviewed run_id and validate payload before use.
CREATE VIEW IF NOT EXISTS migration_verified_cms_pages AS
SELECT d.run_id,
 substr(d.document_path,length('landbdCmsPages/')+1) AS slug,
 d.source_update_time,
 d.payload_sha256,
 d.fields_json
FROM firestore_stage_documents d
JOIN migration_runs r ON r.run_id=d.run_id
JOIN migration_collection_checks c ON c.run_id=d.run_id AND c.collection_path=d.collection_path
WHERE r.source_project='smart-khotiyan'
 AND r.state='verified'
 AND c.source_count=c.target_count
 AND c.target_count=(SELECT count(*) FROM firestore_stage_documents x
                     WHERE x.run_id=d.run_id AND x.collection_path=d.collection_path)
 AND d.collection_path='landbdCmsPages'
 AND d.document_path IN ('landbdCmsPages/about','landbdCmsPages/privacy','landbdCmsPages/terms','landbdCmsPages/faq','landbdCmsPages/api-docs','landbdCmsPages/homepage','landbdCmsPages/navigation','landbdCmsPages/footer','landbdCmsPages/notice')
 AND json_extract(d.fields_json,'$.published.booleanValue')=1;
