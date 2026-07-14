from django.db import models

from django.db import models
from django.contrib.auth.models import AbstractUser

class User(AbstractUser):
    class Role(models.TextChoices):
        USER = 'user', 'Пользователь'
        STAFF_TEACHER = 'staff', 'Преподаватель/Сотрудник'
        ADMIN = 'admin', 'Администратор'

    role = models.CharField(
        max_length=10,
        choices=Role.choices,
        default=Role.USER,
        verbose_name='Роль'
    )

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True, verbose_name='Название категории')
    
    class Meta:
        verbose_name = 'Категория'
        verbose_name_plural = 'Категории'

    def __str__(self):
        return self.name


class Resource(models.Model):
    name = models.CharField(max_length=200, verbose_name='Название объекта')
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='resources', verbose_name='Категория')
    description = models.TextField(blank=True, verbose_name='Описание')
    
    quantity = models.PositiveIntegerField(default=1, verbose_name='Доступное количество')

    class Meta:
        verbose_name = 'Ресурс (Объект)'
        verbose_name_plural = 'Ресурсы (Объекты)'

    def __str__(self):
        return f"{self.name} (Кол-во: {self.quantity})"


class Booking(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'На рассмотрении'
        APPROVED = 'approved', 'Подтверждено'
        REJECTED = 'rejected', 'Отклонено'
        CANCELLED = 'cancelled', 'Отменено'
        COMPLETED = 'completed', 'Завершено'

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='bookings', verbose_name='Пользователь')
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name='bookings', verbose_name='Объект бронирования')
    
    date = models.DateField(verbose_name='Дата бронирования')
    start_time = models.TimeField(verbose_name='Время начала')
    end_time = models.TimeField(verbose_name='Время окончания')
    
    status = models.CharField(
        max_length=15, 
        choices=Status.choices, 
        default=Status.PENDING,
        verbose_name='Статус'
    )
    comment = models.TextField(blank=True, verbose_name='Комментарий пользователя')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания заявки')

    class Meta:
        verbose_name = 'Бронирование'
        verbose_name_plural = 'Бронирования'
        ordering = ['-date', '-start_time']

    def __str__(self):
        return f"{self.resource.name} | {self.date} ({self.start_time}-{self.end_time}) | {self.user.username}"