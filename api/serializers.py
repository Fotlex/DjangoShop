from rest_framework import serializers
from django.db.models import Q

from .models import User, Category, Resource, Booking


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role')

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ('username', 'email', 'password')

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password']
        )
        return user

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'

class ResourceSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), source='category', write_only=True
    )

    class Meta:
        model = Resource
        fields = '__all__'

class BookingSerializer(serializers.ModelSerializer):
    resource_detail = ResourceSerializer(source='resource', read_only=True)
    user = serializers.ReadOnlyField(source='user.username')

    class Meta:
        model = Booking
        fields = '__all__'
        read_only_fields = ('status', 'user')

    def validate(self, data):
        start_time = data.get('start_time')
        end_time = data.get('end_time')
        resource = data.get('resource')
        date = data.get('date')

        if start_time >= end_time:
            raise serializers.ValidationError({
                "time": "Время окончания должно быть позже времени начала."
            })

        overlapping_bookings = Booking.objects.filter(
            resource=resource,
            date=date,
            status__in=[Booking.Status.PENDING, Booking.Status.APPROVED], # Считаем только активные брони
            start_time__lt=end_time,
            end_time__gt=start_time
        )

        if self.instance:
            overlapping_bookings = overlapping_bookings.exclude(pk=self.instance.pk)

        if overlapping_bookings.count() >= resource.quantity:
            raise serializers.ValidationError({
                "error": f"Ресурс '{resource.name}' недоступен на выбранное время. Свободно единиц: 0."
            })

        return data