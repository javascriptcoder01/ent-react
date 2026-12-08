import { DataTypes, Sequelize } from "sequelize";
import { sequelize } from "../db.js";

const Employee = sequelize.define(
    "Employee",
    {
      app_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      username: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      password: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      dob: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      gender: {
        type: DataTypes.ENUM("M", "F", "O"),
        allowNull: false,
      },
      phoneNumber: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
          isNumeric: true,
          len: [10, 15],
        },
      },
      email: {
        type: DataTypes.STRING,
      },
      address: {
        type: DataTypes.STRING,
      },
      dept: {
        type: DataTypes.STRING,
      },
      desg: {
        type: DataTypes.STRING,
      },
      doj: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      qualification: {
        type: DataTypes.STRING,
      },
      exp: {
        type: DataTypes.STRING,
      },
      shiftTimming: {
        type: DataTypes.STRING,
      },
      emerCont: {
        type: DataTypes.STRING,
      },
      emerContMobile: {
        type: DataTypes.STRING,
      },
      empImage: {
        type: DataTypes.STRING,
      },
      master: {
        type: DataTypes.BOOLEAN,
        defaultValue:0
      },
      status: {
        type:DataTypes.BOOLEAN,
        defaultValue:1
      }
    },
    {
      timestamps: true,
      alter: true,
      tableName: "employees",
    }
  );


  const EmployeeExtra = sequelize.define('EmployeeExtra', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    emp_id: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'employees', key: 'id' }, onDelete: 'CASCADE' },
    // ESIC
    esicNumber:   { type: DataTypes.STRING,   allowNull: true },
    esicRegDate:  { type: DataTypes.DATEONLY, allowNull: true },
    // PF
    pfNumber:     { type: DataTypes.STRING,    allowNull: true },
    pfUAN:        { type: DataTypes.STRING,    allowNull: true },
    pfRegDate:    { type: DataTypes.DATEONLY,  allowNull: true },
    // Salary
    basicSalary:  { type: DataTypes.DECIMAL(10,2), allowNull: true },
    hra:          { type: DataTypes.DECIMAL(10,2), allowNull: true },
    allowances:   { type: DataTypes.DECIMAL(10,2), allowNull: true },
    ctc:          { type: DataTypes.DECIMAL(10,2), allowNull: true },
    // Documents - Personal
    aadhar:       { type: DataTypes.STRING,    allowNull: true },
    pan:          { type: DataTypes.STRING,    allowNull: true },
    passport:     { type: DataTypes.STRING,    allowNull: true },
    // Qualification
    highestQualification: { type: DataTypes.STRING, allowNull: true },
    institution:          { type: DataTypes.STRING, allowNull: true },
    passingYear:          { type: DataTypes.INTEGER, allowNull: true },
    // Bank
    bankAccount:  { type: DataTypes.STRING, allowNull: true },
    ifsc:         { type: DataTypes.STRING, allowNull: true },
    bankName:     { type: DataTypes.STRING, allowNull: true },
    // New: array of document filenames
    documents:    { type: DataTypes.JSON,   allowNull: true },
  }, {
    tableName: 'employee_extras',
    timestamps: true,
    underscored: true,
  });
  // EmployeeExtra.sync({force:true})
  Employee.hasOne(EmployeeExtra, { foreignKey: 'emp_id', as: 'extra' });
  EmployeeExtra.belongsTo(Employee, { foreignKey: 'emp_id', as: 'employee' });
// Employee.sync({force:true})
export {Employee,EmployeeExtra};