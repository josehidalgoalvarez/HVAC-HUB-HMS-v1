-- Migration 066: Seed Noble Trade (Kingston) and Oomen's Glass Ltd suppliers

INSERT INTO `supplier` (`name`, `contact_name`, `phone`, `email`, `address`, `hours`, `account_number`, `created_at`, `updated_at`)
SELECT 'Noble Trade (Kingston)', '', '613-384-9436', '', '1343 Midland Ave, Kingston, ON', 'Mon-Fri 6:30am-5:00pm', '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM `supplier` WHERE `name` = 'Noble Trade (Kingston)');

INSERT INTO `supplier` (`name`, `contact_name`, `phone`, `email`, `address`, `hours`, `account_number`, `created_at`, `updated_at`)
SELECT 'Oomen''s Glass Ltd', '', '613-547-5494', 'reception@oomensglass.com', '125 Duff St, Kingston, ON K7K 2L6', 'Mon-Fri 8:00am-4:30pm', '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM `supplier` WHERE `name` = 'Oomen''s Glass Ltd');
