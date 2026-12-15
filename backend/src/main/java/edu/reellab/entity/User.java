package edu.reellab.entity;
import jakarta.persistence.*;
import java.time.Instant;
@Entity @Table(name="USERS") public class User {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) @Column(name="USER_ID") private Long id;
 @Column(nullable=false,unique=true) private String username; @Column(nullable=false,unique=true) private String email;
 @Column(nullable=false) private String password; @Lob private String bio; @Lob @Column(name="PROFILE_IMAGE") private byte[] profileImage;
 @Column(name="GOOGLE_SUBJECT",unique=true) private String googleSubject;
 @Column(name="PROFILE_TYPE") private String profileType; @Column(name="CREATED_AT") private Instant createdAt; @Column(name="UPDATED_AT") private Instant updatedAt; @Column(name="ROLE",nullable=false) private String role="USER"; @Column(name="TOKEN_VERSION",nullable=false) private Long tokenVersion=0L;
 public User(){} public Long getId(){return id;} public String getUsername(){return username;} public String getEmail(){return email;}
 public String getPassword(){return password;} public String getGoogleSubject(){return googleSubject;} public String getBio(){return bio;} public byte[] getProfileImage(){return profileImage;} public String getProfileType(){return profileType;} public Instant getCreatedAt(){return createdAt;} public Instant getUpdatedAt(){return updatedAt;} public String getRole(){return role;} public Long getTokenVersion(){return tokenVersion;}
 public void setUsername(String v){username=v;} public void setEmail(String v){email=v;} public void setPassword(String v){password=v;} public void setGoogleSubject(String v){googleSubject=v;} public void setBio(String v){bio=v;} public void setProfileImage(byte[] v){profileImage=v;} public void setProfileType(String v){profileType=v;}
}
