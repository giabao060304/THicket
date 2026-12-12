import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppController } from './app.controller';
import { getJwtOptions } from './config/jwt.config';
import { PrismaModule } from './database/prisma.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { AuthModule } from './modules/auth/auth.module';
import { CheckInsModule } from './modules/check-ins/check-ins.module';
import { CompetitionsModule } from './modules/competitions/competitions.module';
import { MatchesModule } from './modules/matches/matches.module';
import { MatchSeatsModule } from './modules/match-seats/match-seats.module';
import { MediaModule } from './modules/media/media.module';
import { NewsModule } from './modules/news/news.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { OrdersModule } from './modules/orders/orders.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PromotionsModule } from './modules/promotions/promotions.module';
import { RefundsModule } from './modules/refunds/refunds.module';
import { ReportsModule } from './modules/reports/reports.module';
import { RolesModule } from './modules/roles/roles.module';
import { SeasonsModule } from './modules/seasons/seasons.module';
import { SeatHoldsModule } from './modules/seat-holds/seat-holds.module';
import { SeatsModule } from './modules/seats/seats.module';
import { SectionsModule } from './modules/sections/sections.module';
import { SettingsModule } from './modules/settings/settings.module';
import { StadiumsModule } from './modules/stadiums/stadiums.module';
import { StaffAssignmentsModule } from './modules/staff-assignments/staff-assignments.module';
import { StandsModule } from './modules/stands/stands.module';
import { SupportModule } from './modules/support/support.module';
import { TeamsModule } from './modules/teams/teams.module';
import { TicketsModule } from './modules/tickets/tickets.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    PrismaModule,
    AuditLogsModule,
    AuthModule,
    CheckInsModule,
    CompetitionsModule,
    MatchesModule,
    MatchSeatsModule,
    MediaModule,
    NewsModule,
    NotificationsModule,
    OrdersModule,
    PaymentsModule,
    PromotionsModule,
    RefundsModule,
    ReportsModule,
    RolesModule,
    SeasonsModule,
    SeatHoldsModule,
    SeatsModule,
    SectionsModule,
    SettingsModule,
    StadiumsModule,
    StaffAssignmentsModule,
    StandsModule,
    SupportModule,
    TeamsModule,
    TicketsModule,
    UsersModule,
    JwtModule.registerAsync({
      global: true,
      useFactory: getJwtOptions,
    }),
  ],
  controllers: [AppController],
})
export class AppModule {}
