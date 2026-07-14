from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Category, Resource, Booking

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (
        ('Роль в системе бронирования', {'fields': ('role',)}),
    )
    list_display = ('username', 'email', 'role', 'is_staff')
    list_filter = ('role', 'is_staff', 'is_superuser')

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('id', 'name')

@admin.register(Resource)
class ResourceAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'category', 'quantity')
    list_filter = ('category',)
    search_fields = ('name',)

@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ('id', 'resource', 'user', 'date', 'start_time', 'end_time', 'status')
    list_filter = ('status', 'date', 'resource')
    search_fields = ('user__username', 'resource__name')