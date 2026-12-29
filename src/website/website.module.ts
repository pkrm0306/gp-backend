import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { WebsiteController } from './website.controller';
import { WebsiteService } from './website.service';
import {
  NewsletterSubscriber,
  NewsletterSubscriberSchema,
} from './schemas/newsletter-subscriber.schema';
import {
  ContactMessage,
  ContactMessageSchema,
} from './schemas/contact-message.schema';
import { Event, EventSchema } from '../events/schemas/event.schema';
import {
  EventRegistration,
  EventRegistrationSchema,
} from '../events/schemas/event-registration.schema';
import {
  EventRegistrationIdCounter,
  EventRegistrationIdCounterSchema,
} from '../events/schemas/event-registration-id-counter.schema';
import {
  Product,
  ProductSchema,
} from '../product-registration/schemas/product.schema';
import {
  Manufacturer,
  ManufacturerSchema,
} from '../manufacturers/schemas/manufacturer.schema';
import {
  Category,
  CategorySchema,
} from '../categories/schemas/category.schema';
import { Country, CountrySchema } from '../countries/schemas/country.schema';
import { State, StateSchema } from '../states/schemas/state.schema';
import {
  VendorUser,
  VendorUserSchema,
} from '../vendor-users/schemas/vendor-user.schema';
import { ManufacturersModule } from '../manufacturers/manufacturers.module';
import { CategoriesModule } from '../categories/categories.module';
import { SectorsModule } from '../sectors/sectors.module';
import { ProductRegistrationModule } from '../product-registration/product-registration.module';
import { AdminModule } from '../admin/admin.module';
import { GalleryModule } from '../gallery/gallery.module';
import { SummitsModule } from '../summits/summits.module';
import {
  Notification,
  NotificationSchema,
} from '../common/schemas/notification.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { WebsiteAnalyticsModule } from './website-analytics.module';
import { RecaptchaService } from '../common/services/recaptcha.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: NewsletterSubscriber.name, schema: NewsletterSubscriberSchema },
      { name: ContactMessage.name, schema: ContactMessageSchema },
      { name: Event.name, schema: EventSchema },
      { name: EventRegistration.name, schema: EventRegistrationSchema },
      {
        name: EventRegistrationIdCounter.name,
        schema: EventRegistrationIdCounterSchema,
      },
      { name: Product.name, schema: ProductSchema },
      { name: Manufacturer.name, schema: ManufacturerSchema },
      { name: Category.name, schema: CategorySchema },
      { name: Country.name, schema: CountrySchema },
      { name: State.name, schema: StateSchema },
      { name: VendorUser.name, schema: VendorUserSchema },
      { name: Notification.name, schema: NotificationSchema },
    ]),
    ManufacturersModule,
    CategoriesModule,
    SectorsModule,
    ProductRegistrationModule,
    AdminModule,
    GalleryModule,
    SummitsModule,
    NotificationsModule,
    WebsiteAnalyticsModule,
  ],
  controllers: [WebsiteController],
  providers: [WebsiteService, RecaptchaService],
})
export class WebsiteModule {}
