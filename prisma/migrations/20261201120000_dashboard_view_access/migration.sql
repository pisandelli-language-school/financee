ALTER TABLE `Role`
  ADD COLUMN `dashboardFinancialEnabled` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `dashboardOperationalEnabled` BOOLEAN NOT NULL DEFAULT true;
