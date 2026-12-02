
@echo off

cd /d "C:\Users\ASUS\Desktop\hotel-management-system\backend"

echo ======================================== >> "C:\Users\ASUS\Desktop\hotel-management-system\backend\preventive_maintenance.log"
echo Scheduler started at %date% %time% >> "C:\Users\ASUS\Desktop\hotel-management-system\backend\preventive_maintenance.log"

echo Running preventive equipment maintenance...
"C:\Users\ASUS\Desktop\hotel-management-system\backend\venv\Scripts\python.exe" manage.py check_preventive_maintenance >> "C:\Users\ASUS\Desktop\hotel-management-system\backend\preventive_maintenance.log" 2>&1

echo Running scheduled room maintenance...
"C:\Users\ASUS\Desktop\hotel-management-system\backend\venv\Scripts\python.exe" manage.py start_scheduled_room_maintenance >> "C:\Users\ASUS\Desktop\hotel-management-system\backend\preventive_maintenance.log" 2>&1

echo Scheduler finished at %date% %time% >> "C:\Users\ASUS\Desktop\hotel-management-system\backend\preventive_maintenance.log"
