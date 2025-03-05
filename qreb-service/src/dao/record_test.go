package dao

import (
	"fmt"
	"testing"
)

func TestCreateRecord(t *testing.T) {
	var err error
	record := Record{}
	err = InitDatabase()
	if err != nil {
		t.Fatal(err.Error())
	}
	record.Content = "This is a sentence for test"
	record.UserID = 1
	record.Status = RecordStatusNew
	err = record.Save()
	if err != nil {
		t.Fatal(err.Error())
	}
}

func TestUpdateRecord(t *testing.T) {
	var err error
	record := Record{}
	err = InitDatabase()
	if err != nil {
		t.Fatal(err.Error())
	}
	record.ID = 1
	record.Content = "This is a sentence for test update"
	record.UserID = 1
	record.Status = RecordStatusNew
	err = record.Save()
	if err != nil {
		t.Fatal(err.Error())
	}
}

func TestLoadRecord(t *testing.T) {
	var err error
	record := Record{}
	err = InitDatabase()
	if err != nil {
		t.Fatal(err.Error())
	}
	record.ID = 1
	err = record.Load()
	if err != nil {
		t.Fatal(err.Error())
	}
	fmt.Printf(record.Content)
}
