ALTER TABLE "Room"
ADD CONSTRAINT "Room_capacity_positive_check" CHECK ("capacity" > 0);