# Structured Data Schema Update - HCSA Mock Dataset

**Date:** 2026-06-21  
**Status:** Ready for deployment  

## Overview

Updated the structured dataset schema to match the actual HCSA Mock Dataset for AI-Driven LLM Prototype. The system now supports ingesting all 4 datasets with their complete column sets instead of the minimal placeholder schema.

---

## Files Changed

### 1. Schema Registry
**File:** `kadb-backend/backend/src/services/ingestion/dataset_schema_registry.py`

Updated the `REGISTRY` dict with all actual columns from the HCSA datasets:

- **contractors** (10 columns → 10 columns): Full contractor information with ratings
- **projects** (3 columns → 9 columns): Project details including dates and costs
- **permits** (3 columns → 10 columns): Regulatory permits with approval and conditions
- **inspections** (4 columns → 12 columns): Detailed inspection findings and rectification

### 2. Database Migration
**File:** `kadb-backend/backend/alembic/versions/0065_update_dataset_tables_hcsa_schema.py` (NEW)

Creates Alembic migration that:
- Drops old placeholder tables (with minimal schema)
- Creates new tables with all HCSA columns
- Preserves all constraints, indexes, and relationships
- Includes downgrade path to restore original schema if needed

### 3. ORM Models
**File:** `kadb-backend/backend/src/models/dataset.py`

Updated all four model classes:

#### DsContractor
| Python Attr | DB Column | Type | Notes |
|---|---|---|---|
| Contractor_Id | Contractor Id | TEXT | Natural key, NOT NULL |
| Contractor_Name | Contractor Name | TEXT | |
| Contact_Number | Contact Number | TEXT | |
| Company_Address | Company Address | TEXT | |
| Contract_Start_Date | Contract Start Date | DATE | |
| Contractor_Rating | Contractor Rating | TEXT | |
| Sustainability_Rating | Sustainability Rating | TEXT | |
| Financial_Health_Rating | Financial Health Rating | TEXT | |
| Engagement_Status | Engagement Status | TEXT | |
| Number_of_Completed_Projects | Number of Completed Projects | INTEGER | |

#### DsProject
| Python Attr | DB Column | Type | Notes |
|---|---|---|---|
| Project_ID | Project ID | TEXT | Natural key, NOT NULL |
| Project_Name | Project Name | TEXT | |
| Contractor_ID | Contractor ID | TEXT | Join key to contractors |
| Project_Start_Date | Project Start Date | DATE | |
| Scheduled_Completion_Date | Scheduled Completion Date | DATE | |
| Actual_Completion_Date | Actual Completion Date | DATE | |
| Project_Status | Project Status | TEXT | |
| Estimated_Cost_SGD | Estimated Cost (SGD) | INTEGER | |
| Actual_Cost_SGD | Actual Cost (SGD) | INTEGER | |

#### DsPermit
| Python Attr | DB Column | Type | Notes |
|---|---|---|---|
| Permit_ID | Permit ID | TEXT | Natural key, NOT NULL |
| Assignment_ID | Assignment ID | TEXT | Join key to projects |
| Permit_Type | Permit Type | TEXT | |
| Permit_Category | Permit Category | TEXT | |
| Approval_Date | Approval Date | DATE | |
| Expiry_Date | Expiry Date | DATE | |
| Permit_Status | Permit Status | TEXT | |
| Permit_Conditions | Permit Conditions | INTEGER | Total conditions count |
| Conditions_Met | Conditions Met | INTEGER | Satisfied conditions count |
| Processing_Fee_SGD | Processing fee (SGD) | INTEGER | |

#### DsInspection
| Python Attr | DB Column | Type | Notes |
|---|---|---|---|
| Inspection_ID | Inspection ID | TEXT | Natural key, NOT NULL |
| Case_ID | Case ID | TEXT | Join key to projects |
| Inspection_Date | Inspection Date | DATE | |
| Inspection_Type | Inspection Type | TEXT | |
| Inspector_Company | Inspector Company | TEXT | |
| Inspection_Result | Inspection Result | TEXT | |
| Defects_Found | Defects Found | INTEGER | |
| Rectification_Required | Rectification Required | INTEGER | |
| Rectification_Deadline | Rectification Deadline | DATE | |
| Rectification_Completed | Rectification Completed | INTEGER | |
| Follow_up_Inspection_Date | Follow up Inspection Date | DATE | |
| Inspection_Cost_Sgd | Inspection Cost Sgd | INTEGER | |

---

## Data Files Analyzed

All files from: `~/Downloads/HCSA_data/Mock_Dataset_for_AI-Driven_LLM_Prototype/Structured Datasets/`

### File Inventory

| File | Dataset | Rows | Columns |
|---|---|---|---|
| Permits.xlsx | permits | 317 | 10 |
| Development Projects.xlsx | projects | 289 | 9 |
| Contractor listing.xlsx | contractors | 253 | 10 |
| Inspections.xlsx | inspections | 297 | 12 |

---

## Deployment Steps

### 1. Run Migration
```bash
cd /Users/sanchit/Workspace/python-ws/ms-agents/ms-infra
make build-kadb && make up-kadb
```

The migration will execute automatically on startup.

### 2. Verify Schema
```bash
# Check tables exist
make shell-kadb-db
\d ds_permits
\d ds_contractors
\d ds_projects
\d ds_inspections
```

### 3. Upload Test Data
Once deployed, you can upload the HCSA Excel files:
1. Navigate to KADB UI → Upload Content → Structured Data
2. Select dataset (e.g., "permits")
3. Upload the corresponding Excel file (e.g., Permits.xlsx)

---

## Validation

The ingestion service now validates uploaded files against the actual schema:

✅ **Column Names:** Excel column names must match exactly (title case with spaces)
- `Permit ID` → ✅
- `permit_id` → ❌
- `PermitID` → ❌

✅ **Required Columns:** All dataset columns are required (no optional columns)

✅ **Data Types:** Automatic coercion:
- DATE columns: parsed via pandas.to_datetime()
- INTEGER columns: cast via int()
- TEXT columns: string coercion

---

## Backward Compatibility

- Old placeholder schema is retained in the `downgrade()` function
- If needed, you can rollback to migration 0064
- Existing uploaded data will be lost on rollback (tables are recreated)

---

## Testing Checklist

- [ ] Migration runs successfully
- [ ] Tables created with correct schema
- [ ] Permits.xlsx uploads without column mismatch error
- [ ] Vector DB ingestion (content summary embedding) works
- [ ] Text-to-SQL queries can access structured data
- [ ] All 4 datasets upload successfully
- [ ] Inspect structured_datasets metadata table for correct column_metadata

---

## Next Steps (Optional)

1. **Update Text-to-SQL Prompt:** If the agent references dataset columns, update prompt context in `text_to_sql_service.py` with new column names
2. **Add Join Views:** Create SQL views for common cross-dataset joins (e.g., permits → projects → contractors)
3. **Update API Docs:** Reflect new schema in any public API documentation

---

## Contact

For questions about the schema, refer to:
- Dataset definitions: `kadb-backend/backend/src/services/ingestion/dataset_schema_registry.py`
- Migration details: `kadb-backend/backend/alembic/versions/0065_*`
- ORM models: `kadb-backend/backend/src/models/dataset.py`
