export type Json = string | number | boolean | null | { [key: string]: Json } | Json[]

export interface Database {
  public: {
    Tables: {
      theaters: {
        Row: Theater
        Insert: Omit<Theater, 'id' | 'created_at'>
        Update: Partial<Omit<Theater, 'id' | 'created_at'>>
      }
      screens: {
        Row: Screen
        Insert: Omit<Screen, 'id' | 'created_at'>
        Update: Partial<Omit<Screen, 'id' | 'created_at'>>
      }
      seats: {
        Row: Seat
        Insert: Omit<Seat, 'id'>
        Update: Partial<Omit<Seat, 'id'>>
      }
      movies: {
        Row: Movie
        Insert: Omit<Movie, 'id' | 'created_at'>
        Update: Partial<Omit<Movie, 'id' | 'created_at'>>
      }
      showtimes: {
        Row: Showtime
        Insert: Omit<Showtime, 'id' | 'created_at'>
        Update: Partial<Omit<Showtime, 'id' | 'created_at'>>
      }
      customers: {
        Row: Customer
        Insert: Omit<Customer, 'id' | 'created_at'>
        Update: Partial<Omit<Customer, 'id' | 'created_at'>>
      }
      bookings: {
        Row: Booking
        Insert: Omit<Booking, 'id' | 'created_at'>
        Update: Partial<Omit<Booking, 'id' | 'created_at'>>
      }
      booking_seats: {
        Row: BookingSeat
        Insert: Omit<BookingSeat, 'id'>
        Update: Partial<Omit<BookingSeat, 'id'>>
      }
    }
  }
}

export interface Theater {
  id: string
  name: string
  address: string
  city: string
  state: string
  zip: string
  phone: string | null
  created_at: string
}

export interface Screen {
  id: string
  theater_id: string
  name: string
  total_seats: number
  screen_type: 'standard' | 'imax' | '4dx' | 'dolby'
  created_at: string
}

export interface Seat {
  id: string
  screen_id: string
  row_label: string
  seat_number: number
  seat_type: 'standard' | 'premium' | 'accessible'
}

export interface Movie {
  id: string
  title: string
  description: string | null
  duration_minutes: number
  rating: string | null
  genre: string | null
  poster_url: string | null
  created_at: string
}

export interface Showtime {
  id: string
  movie_id: string
  screen_id: string
  start_time: string
  end_time: string
  base_price: number
  created_at: string
}

export interface Customer {
  id: string
  auth_user_id: string | null
  first_name: string
  last_name: string
  email: string
  phone: string | null
  created_at: string
}

export interface Booking {
  id: string
  customer_id: string
  showtime_id: string
  total_price: number
  status: 'pending' | 'confirmed' | 'cancelled'
  created_at: string
}

export interface BookingSeat {
  id: string
  booking_id: string
  seat_id: string
  price: number
}
