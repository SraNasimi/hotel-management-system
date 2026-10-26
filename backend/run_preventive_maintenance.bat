@echo off
cd /d "C:\Users\ASUS\Desktop\hotel-management-system\backend"
"C:\Users\ASUS\Desktop\hotel-management-system\backend\venv\Scripts\python.exe" manage.py check_preventive_maintenance >> "C:\Users\ASUS\Desktop\hotel-management-system\backend\preventive_maintenance.log" 2>&1
