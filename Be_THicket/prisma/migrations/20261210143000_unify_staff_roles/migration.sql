BEGIN;

INSERT INTO roles (code) VALUES ('STAFF') ON CONFLICT (code) DO NOTHING;
INSERT INTO permissions (code) VALUES ('staff:workspace') ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('ADMIN', 'STAFF') AND p.code = 'staff:workspace'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT DISTINCT ur.user_id, staff.id
FROM user_roles ur JOIN roles legacy ON legacy.id = ur.role_id
CROSS JOIN roles staff
WHERE staff.code = 'STAFF' AND legacy.code IN ('TICKET_STAFF', 'CHECK_IN_STAFF', 'SUPPORT_STAFF')
ON CONFLICT (user_id, role_id) DO NOTHING;

DELETE FROM user_roles ur USING roles r
WHERE ur.role_id = r.id AND r.code IN ('TICKET_STAFF', 'CHECK_IN_STAFF', 'SUPPORT_STAFF');

DELETE FROM role_permissions rp USING roles r
WHERE rp.role_id = r.id AND r.code IN ('TICKET_STAFF', 'CHECK_IN_STAFF', 'SUPPORT_STAFF');

DELETE FROM roles WHERE code IN ('TICKET_STAFF', 'CHECK_IN_STAFF', 'SUPPORT_STAFF');

COMMIT;
