import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { User } from './entities/user.entity';
import { JwtService } from '@nestjs/jwt';
import { CreateUserDto, LoginUserDto } from './dto';
import * as bcrypt from 'bcrypt';
import {
  BadRequestException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';

describe('AuthService', () => {
  let authService: AuthService;
  let mockPrisma: { user: { create: jest.Mock; findFirst: jest.Mock } };

  beforeEach(async () => {
    mockPrisma = { user: { create: jest.fn(), findFirst: jest.fn() } };

    const mockJwtService = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        AuthService,
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(authService).toBeDefined();
  });

  it('should create a user and return user with token', async () => {
    const dto: CreateUserDto = {
      email: 'test@google.com',
      password: 'Abc123',
      fullName: 'prueba usuario',
    };

    const user = {
      email: dto.email,
      fullName: dto.fullName,
      id: '1',
      isActive: true,
      roles: ['user'],
    } as User;

    mockPrisma.user.create.mockResolvedValue(user);
    jest.spyOn(bcrypt, 'hashSync').mockReturnValue('adfdafwkere');

    const result = await authService.create(dto);

    expect(bcrypt.hashSync).toHaveBeenCalledWith('Abc123', 10);

    expect(result).toEqual({ user, token: 'mock-jwt-token' });
  });

  it('should save the email trimmed and in lowercase', async () => {
    mockPrisma.user.create.mockResolvedValue({ id: '1' });

    await authService.create({
      email: '  TEst@gmAil.com  ',
      password: 'Abc123',
      fullName: 'prueba usuario',
    });

    expect(mockPrisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ email: 'test@gmail.com' }),
    });
  });

  it('should throw an error if email already exists', async () => {
    const dto: CreateUserDto = {
      email: 'test@google.com',
      password: 'Abc123',
      fullName: 'prueba usuario',
    };

    mockPrisma.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.5.0',
        meta: {
          driverAdapterError: { cause: { constraint: { fields: ['email'] } } },
        },
      }),
    );

    await expect(authService.create(dto)).rejects.toThrow(BadRequestException);
    await expect(authService.create(dto)).rejects.toThrow(
      'Key (email)=(test@google.com) already exists.',
    );
  });

  it('should throw an internal server error', async () => {
    const dto: CreateUserDto = {
      email: 'test@google.com',
    } as CreateUserDto;

    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {}); // para que no se muestren los mensajes en consola
    mockPrisma.user.create.mockRejectedValue({
      code: '999',
      detail: 'Unhandled error',
    });

    await expect(authService.create(dto)).rejects.toThrow(
      InternalServerErrorException,
    );
    await expect(authService.create(dto)).rejects.toThrow(
      'Please check server logs',
    );

    expect(console.log).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledTimes(2);
    expect(console.log).toHaveBeenCalledWith({
      code: '999',
      detail: 'Unhandled error',
    });

    logSpy.mockRestore();
  });

  it('should login user and return token', async () => {
    const dto: LoginUserDto = {
      email: 'test@google.com',
      password: 'Abc123',
    };

    const user = {
      id: '1',
      email: dto.email,
      password: 'hashed-password',
      isActive: true,
      roles: ['user'],
      fullName: 'test user',
    } as User;

    mockPrisma.user.findFirst.mockResolvedValue(user);
    jest.spyOn(bcrypt, 'compareSync').mockReturnValue(true);

    const result = await authService.login(dto);

    const { password, ...userWithoutPassword } = user;
    expect(result).toEqual({
      user: userWithoutPassword,
      token: 'mock-jwt-token',
    });
    expect(result.user).not.toHaveProperty('password');
    expect(mockPrisma.user.findFirst).toHaveBeenCalledWith({
      where: { email: dto.email, isActive: true },
      omit: { password: false },
    });
  });

  it('should throw an Unauthorized exception if user does not exists', async () => {
    const dto = { email: 'test@google.com' } as LoginUserDto;

    mockPrisma.user.findFirst.mockResolvedValue(null);

    await expect(authService.login(dto)).rejects.toThrow(UnauthorizedException);
    await expect(authService.login(dto)).rejects.toThrow(
      'Credentials are not valid (email)',
    );
  });

  it('should throw an Unauthorized exception if password not match', async () => {
    const dto = { email: 'test@google.com' } as LoginUserDto;

    mockPrisma.user.findFirst.mockResolvedValue({ password: 'xyz123' });

    jest.spyOn(bcrypt, 'compareSync').mockReturnValue(false);

    await expect(authService.login(dto)).rejects.toThrow(UnauthorizedException);
    await expect(authService.login(dto)).rejects.toThrow(
      'Credentials are not valid (password)',
    );
  });

  it('should check auth status and return user with new token', async () => {
    const user = {
      id: '1',
      email: 'test@google.com',
      password: '123',
      fullName: 'test user',
      isActive: false,
      roles: ['user', 'admin'],
    } as User;

    const result = await authService.checkAuthStatus(user);
    expect(result).toEqual({ user, token: 'mock-jwt-token' });
  });
});
